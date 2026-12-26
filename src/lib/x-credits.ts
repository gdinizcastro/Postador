// Créditos do X: a API do X cobra por post, então publicar lá gasta créditos comprados à parte do plano.
// - Compra avulsa por Pix (PixPayment com xCredits > 0) ou recarga mensal no cartão (XCreditSubscription).
// - O débito acontece ao publicar (src/worker/process-post.ts) e é desfeito se o X recusar o post.
// - Os créditos não vencem.
import { BillingError, STATUS, type CardInfo } from "./billing";
import { db } from "./db";
import { cancelPreapproval, createXRecharge, getPreapproval, searchAuthorizedPayments, type AuthorizedPayment, type Preapproval } from "./mercadopago";
import { onXCreditsAdded } from "./notify";
import { canUseXCredits } from "./plans";
import { LimitError } from "./limits";
import { X_PACK } from "./x-credits-pack";
import { formatCredits, X_LINK_POST_CREDITS, xPostCredits } from "./x-credits-shared";
import type { Prisma } from "@/generated/prisma/client";
import type { XCreditKind } from "@/generated/prisma/enums";

// external_reference da recarga mensal no Mercado Pago (a do plano é só o id da conta).
export const X_RECHARGE_PREFIX = "xcred:";
export const isXRecharge = (pre: Pick<Preapproval, "external_reference">) => !!pre.external_reference?.startsWith(X_RECHARGE_PREFIX);

// É um LimitError: as telas e o MCP já mostram a mensagem dele para a pessoa.
export class XCreditError extends LimitError {}

// Quantidade de pacotes vinda de formulário: de 1 a X_PACK.max.
export function parsePacks(v: unknown) {
  const n = Number(v);
  if (!Number.isInteger(n) || n < 1 || n > X_PACK.max) throw new BillingError(`Escolha de 1 a ${X_PACK.max} pacotes.`);
  return n;
}
export const packsOffer = (packs: number) => ({ credits: X_PACK.credits * packs, amount: Math.round(X_PACK.priceBRL * packs * 100) / 100 });

const isDuplicate = (e: unknown) => (e as { code?: string })?.code === "P2002";

// Coloca créditos na conta e registra no extrato. Com ref, a mesma entrada nunca é lançada duas vezes.
export async function addXCredits(workspaceId: string, e: { kind: XCreditKind; credits: number; amountCents?: number; ref?: string; note?: string }) {
  try {
    await db.$transaction([
      db.xCreditEntry.create({ data: { workspaceId, kind: e.kind, delta: e.credits, amountCents: e.amountCents ?? 0, ref: e.ref, note: e.note } }),
      db.workspace.update({ where: { id: workspaceId }, data: { xCredits: { increment: e.credits } } }),
    ]);
    return true;
  } catch (err) {
    if (e.ref && isDuplicate(err)) return false;
    throw err;
  }
}

// Tira créditos (painel de administração). O saldo nunca fica negativo.
export async function removeXCredits(workspaceId: string, credits: number, note?: string) {
  await db.$transaction(async (tx) => {
    const { count } = await tx.workspace.updateMany({ where: { id: workspaceId, xCredits: { gte: credits } }, data: { xCredits: { decrement: credits } } });
    if (!count) throw new XCreditError("A conta não tem tantos créditos assim.");
    await tx.xCreditEntry.create({ data: { workspaceId, kind: "ADMIN", delta: -credits, note } });
  });
}

// ---------- Uso nas publicações ----------

const postRef = (targetId: string) => `post:${targetId}`;

async function undo(tx: Prisma.TransactionClient, targetId: string) {
  const entry = await tx.xCreditEntry.findUnique({ where: { ref: postRef(targetId) } });
  if (!entry) return;
  // deleteMany: se outro processo já desfez, não devolve duas vezes.
  const { count } = await tx.xCreditEntry.deleteMany({ where: { id: entry.id } });
  if (count) await tx.workspace.update({ where: { id: entry.workspaceId }, data: { xCredits: { increment: -entry.delta } } });
}

// Debita o post do X antes de enviar. Repetir para o mesmo destino não cobra de novo
// (ex.: o worker caiu no meio): o débito anterior é desfeito e refeito com o texto atual.
export async function chargeXPost(workspaceId: string, targetId: string, text: string) {
  const cost = xPostCredits(text);
  await db.$transaction(async (tx) => {
    await undo(tx, targetId);
    const { count } = await tx.workspace.updateMany({ where: { id: workspaceId, xCredits: { gte: cost } }, data: { xCredits: { decrement: cost } } });
    if (!count) throw new XCreditError(`Créditos do X insuficientes: este post usa ${formatCredits(cost)}. Compre em Créditos do X e clique em Tentar de novo.`);
    await tx.xCreditEntry.create({ data: { workspaceId, kind: "POST", delta: -cost, ref: postRef(targetId), note: text.replace(/\s+/g, " ").slice(0, 80) } });
  });
}

// O X não publicou: devolve os créditos (o lançamento some do extrato).
export const undoXPost = (targetId: string) => db.$transaction((tx) => undo(tx, targetId));

// Saldo, quanto já está comprometido com posts agendados no X e o que sobra para novos posts.
export async function xCreditBalance(workspaceId: string, exceptPostId?: string) {
  const [ws, pending] = await Promise.all([
    db.workspace.findUniqueOrThrow({ where: { id: workspaceId }, select: { xCredits: true } }),
    db.postTarget.findMany({
      where: {
        status: "PENDING", socialAccount: { platform: "X" },
        post: { company: { workspaceId }, status: { in: ["SCHEDULED", "PUBLISHING"] }, ...(exceptPostId ? { id: { not: exceptPostId } } : {}) },
      },
      select: { captionOverride: true, post: { select: { caption: true } } },
    }),
  ]);
  const reserved = pending.reduce((sum, t) => sum + xPostCredits(t.captionOverride ?? t.post.caption), 0);
  return { balance: ws.xCredits, reserved, available: Math.max(0, ws.xCredits - reserved) };
}

// Antes de agendar: os textos que vão para o X precisam caber nos créditos livres.
export async function assertXCredits(workspaceId: string, texts: string[], exceptPostId?: string) {
  if (texts.length === 0) return;
  const cost = texts.reduce((sum, t) => sum + xPostCredits(t), 0);
  const { available, reserved } = await xCreditBalance(workspaceId, exceptPostId);
  if (cost > available)
    throw new XCreditError(`Créditos do X insuficientes: este post usa ${formatCredits(cost)} e você tem ${formatCredits(available)} livres` +
      `${reserved ? ` (${formatCredits(reserved)} já estão reservados para posts agendados)` : ""}. Compre mais em Créditos do X ou desmarque o X.`);
}

// Conectar uma conta do X só com créditos (cada conexão também tem custo na API do X).
export const X_CONNECT_MESSAGE = "Para conectar o X, compre primeiro um pacote de créditos do X.";

// ---------- Recarga mensal no cartão ----------

export async function startXRecharge(workspaceId: string, payerEmail: string, cardToken: string, packs: number, card?: CardInfo) {
  const ws = await db.workspace.findUniqueOrThrow({ where: { id: workspaceId }, include: { xCreditSubscription: true } });
  if (!canUseXCredits(ws.plan)) throw new BillingError("Assine um plano antes de ativar a recarga de créditos do X.");
  const current = ws.xCreditSubscription;
  if (current?.status === "AUTHORIZED") throw new BillingError("A recarga mensal já está ativa. Para mudar a quantidade, cancele e ative de novo.");
  // Pagamento recusado numa recarga anterior: ela precisa ser cancelada antes, para não cobrar em dobro.
  if (current && (current.status === "PENDING" || current.status === "PAUSED")) await cancelPreapproval(current.externalId);
  const { credits, amount } = packsOffer(packs);
  const pre = await createXRecharge(`${X_RECHARGE_PREFIX}${workspaceId}`, payerEmail, cardToken, amount, credits);
  const data = {
    externalId: pre.id, status: "PENDING" as const, credits, amountCents: Math.round(amount * 100), currentPeriodEnd: null,
    cardBrand: card?.brand?.slice(0, 30) || null,
    cardLastFour: card?.lastFour && /^\d{4}$/.test(card.lastFour) ? card.lastFour : null,
  };
  await db.xCreditSubscription.upsert({ where: { workspaceId }, create: { workspaceId, ...data }, update: data });
  await applyXRecharge(pre);
}

// Aplica o estado real da recarga (buscado na API). Os créditos entram só com a cobrança paga
// (creditXRecharge). Aviso de uma recarga antiga, já substituída, é ignorado.
export async function applyXRecharge(pre: Preapproval) {
  await db.xCreditSubscription.updateMany({
    where: { externalId: pre.id },
    data: { status: STATUS[pre.status] ?? "PENDING", currentPeriodEnd: pre.next_payment_date ? new Date(pre.next_payment_date) : null },
  });
}

// Cobrança mensal paga: coloca os créditos (uma vez por cobrança).
export async function creditXRecharge(p: AuthorizedPayment) {
  if (!p.preapproval_id || p.payment?.status !== "approved") return false;
  const sub = await db.xCreditSubscription.findUnique({ where: { externalId: p.preapproval_id } });
  if (!sub) return false;
  const added = await addXCredits(sub.workspaceId, {
    kind: "RECHARGE", credits: sub.credits, amountCents: sub.amountCents, ref: `mp:${p.id}`, note: "Recarga mensal",
  });
  if (added) await onXCreditsAdded(sub.workspaceId, sub.credits, sub.amountCents / 100);
  return added;
}

export async function cancelXRecharge(workspaceId: string) {
  const sub = await db.xCreditSubscription.findUnique({ where: { workspaceId } });
  if (!sub || sub.status === "CANCELLED") throw new BillingError("Não há recarga mensal ativa.");
  // Antes de cancelar, credita alguma cobrança já paga cujo aviso ainda não chegou.
  await refreshXRecharge(sub.externalId).catch((e) => console.error("[x-creditos] falha ao conferir recarga", e));
  await applyXRecharge(await cancelPreapproval(sub.externalId));
}

// Confere uma recarga na API: estado e cobranças pagas (reserva para quando o aviso não chega).
export async function refreshXRecharge(externalId: string) {
  await applyXRecharge(await getPreapproval(externalId));
  let added = 0;
  for (const p of (await searchAuthorizedPayments(externalId)).results) if (await creditXRecharge(p)) added++;
  return added;
}

// De hora em hora: confere as recargas e cancela a de quem ficou sem plano pago (não dá para usar os créditos).
export async function resyncXRecharges() {
  const subs = await db.xCreditSubscription.findMany({
    where: { status: { in: ["PENDING", "AUTHORIZED", "PAUSED"] } },
    select: { externalId: true, workspaceId: true, workspace: { select: { plan: true } } },
  });
  let n = 0;
  for (const s of subs) {
    try {
      await refreshXRecharge(s.externalId);
      if (!canUseXCredits(s.workspace.plan)) await cancelXRecharge(s.workspaceId);
      n++;
    } catch (e) {
      console.error("[x-creditos] falha ao conferir recarga", s.externalId, e);
    }
  }
  return n;
}

// ---------- Painel de administração ----------

// Preço da API do X por post, em dólar (docs.x.com, dez/2026): base do custo estimado no painel.
const X_COST_USD = { post: 0.015, link: 0.2 };

export async function xCreditStats(now = new Date()) {
  const since = new Date(now.getTime() - 30 * 86_400_000);
  const [balance, sales, posts, recharges, accounts] = await Promise.all([
    db.workspace.aggregate({ _sum: { xCredits: true } }),
    db.xCreditEntry.aggregate({ where: { kind: { in: ["PURCHASE", "RECHARGE"] }, createdAt: { gte: since } }, _sum: { amountCents: true, delta: true }, _count: true }),
    db.xCreditEntry.groupBy({ by: ["workspaceId", "delta"], where: { kind: "POST", createdAt: { gte: since } }, _count: true }),
    db.xCreditSubscription.count({ where: { status: "AUTHORIZED" } }),
    db.workspace.findMany({
      where: { xCreditEntries: { some: {} } },
      orderBy: { xCredits: "desc" },
      take: 200,
      select: {
        id: true, name: true, xCredits: true, xCreditSubscription: { select: { status: true, credits: true } },
        memberships: { where: { role: "OWNER" }, take: 1, select: { user: { select: { id: true, email: true } } } },
      },
    }),
  ]);
  const usage = new Map<string, { used: number; posts: number; links: number }>();
  for (const p of posts) {
    const u = usage.get(p.workspaceId) ?? { used: 0, posts: 0, links: 0 };
    u.used += -p.delta * p._count;
    if (-p.delta >= X_LINK_POST_CREDITS) u.links += p._count;
    else u.posts += p._count;
    usage.set(p.workspaceId, u);
  }
  const all = [...usage.values()];
  const total = (k: "used" | "posts" | "links") => all.reduce((s, u) => s + u[k], 0);
  return {
    balance: balance._sum.xCredits ?? 0,
    sales30: { count: sales._count, credits: sales._sum.delta ?? 0, amountBRL: (sales._sum.amountCents ?? 0) / 100 },
    used30: total("used"), posts30: total("posts"), links30: total("links"),
    costUSD30: total("posts") * X_COST_USD.post + total("links") * X_COST_USD.link,
    recharges,
    accounts: accounts.map((a) => ({
      id: a.id, name: a.name, balance: a.xCredits, owner: a.memberships[0]?.user ?? null,
      recharge: a.xCreditSubscription?.status === "AUTHORIZED" ? a.xCreditSubscription.credits : null,
      ...(usage.get(a.id) ?? { used: 0, posts: 0, links: 0 }),
    })),
  };
}
