// Regras de cobrança: liga o estado da assinatura no Mercado Pago ao plano do workspace.
import { db } from "./db";
import { onPlanChanged, onSubscriptionCancelled } from "./notify";
import { cancelPreapproval, createProSubscription, createProSubscriptionCheckout, getAuthorizedPayment, getPreapproval, updatePreapprovalCard, type Preapproval } from "./mercadopago";
import type { Plan, SubscriptionStatus } from "@/generated/prisma/enums";

export const STATUS: Record<Preapproval["status"], SubscriptionStatus> = {
  pending: "PENDING", authorized: "AUTHORIZED", paused: "PAUSED", cancelled: "CANCELLED",
};

// Pro enquanto a assinatura está autorizada. Cancelada (ou pausada, ou trocando de cartão):
// continua Pro até o fim do período já pago (currentPeriodEnd), depois volta para Grátis.
export function planFor(status: SubscriptionStatus, paidUntil: Date | null, now = new Date()): Plan {
  if (status === "AUTHORIZED") return "PRO";
  return paidUntil && paidUntil > now ? "PRO" : "FREE";
}

// Data da 1ª cobrança ao assinar: só adia para o fim do período pago se o workspace AINDA é Pro
// (cancelou mas tem dias pagos). Se já voltou ao Grátis (ex.: assinatura de teste apagada à mão),
// cobra na hora: senão o Mercado Pago mostra os dias restantes como "dias grátis".
export function deferredStartDate(plan: Plan, paidUntil: Date | null | undefined, now = new Date()) {
  return plan === "PRO" && paidUntil && paidUntil > now ? paidUntil : undefined;
}

export type CardInfo = { brand?: string | null; lastFour?: string | null };
const cardData = (card?: CardInfo) => ({
  cardBrand: card?.brand?.slice(0, 30) || null,
  cardLastFour: card?.lastFour && /^\d{4}$/.test(card.lastFour) ? card.lastFour : null,
});

// Dias que faltam do período já pago (arredonda para cima; 0 se já passou ou não há data).
export function daysLeft(until: Date | null | undefined, now = new Date()) {
  if (!until) return 0;
  return Math.max(0, Math.ceil((until.getTime() - now.getTime()) / 86_400_000));
}

export class BillingError extends Error {}

// Assina o Pro com cartão (checkout transparente). cardToken vem do formulário do Mercado Pago
// no navegador. Erros do Mercado Pago sobem como MercadoPagoError (ver cardErrorMessage).
export async function subscribeWithCard(workspaceId: string, payerEmail: string, cardToken: string, card?: CardInfo) {
  const ws = await db.workspace.findUniqueOrThrow({ where: { id: workspaceId }, include: { subscription: true } });
  const sub = ws.subscription;
  if (sub?.status === "AUTHORIZED") throw new BillingError("Sua assinatura Pro já está ativa.");
  // Quem cancelou mas ainda tem dias pagos só começa a pagar de novo quando eles acabarem.
  const pre = await createProSubscription(workspaceId, payerEmail, cardToken, deferredStartDate(ws.plan, sub?.currentPeriodEnd));
  // Um checkout antigo (do fluxo com conta Mercado Pago) que ficou pela metade é cancelado.
  if (sub?.status === "PENDING" && sub.externalId !== pre.id) await cancelPreapproval(sub.externalId).catch(() => {});
  await db.subscription.upsert({
    where: { workspaceId },
    create: { workspaceId, externalId: pre.id, status: "PENDING", ...cardData(card) },
    update: { externalId: pre.id, status: "PENDING", ...cardData(card) },
  });
  return applyPreapproval(pre);
}

// Pagar com a conta Mercado Pago: cria a assinatura pendente e devolve o link do Mercado Pago.
// O Pro é liberado quando o Mercado Pago avisa (webhook) ou quando a tela Plano confere a API.
export async function subscribeWithMpAccount(workspaceId: string, payerEmail: string) {
  const ws = await db.workspace.findUniqueOrThrow({ where: { id: workspaceId }, include: { subscription: true } });
  const sub = ws.subscription;
  if (sub?.status === "AUTHORIZED") throw new BillingError("Sua assinatura Pro já está ativa.");
  const pre = await createProSubscriptionCheckout(workspaceId, payerEmail, deferredStartDate(ws.plan, sub?.currentPeriodEnd));
  if (sub?.status === "PENDING" && sub.externalId !== pre.id) await cancelPreapproval(sub.externalId).catch(() => {});
  await db.subscription.upsert({
    where: { workspaceId },
    create: { workspaceId, externalId: pre.id, status: "PENDING", ...cardData() },
    update: { externalId: pre.id, status: "PENDING", ...cardData() },
  });
  if (!pre.init_point) throw new Error("Mercado Pago não devolveu o link de pagamento");
  return pre.init_point;
}

// Troca o cartão da assinatura atual (ativa ou pausada por pagamento recusado).
export async function changeCard(workspaceId: string, cardToken: string, card?: CardInfo) {
  const sub = await db.subscription.findUnique({ where: { workspaceId } });
  if (!sub || (sub.status !== "AUTHORIZED" && sub.status !== "PAUSED"))
    throw new BillingError("Não há assinatura ativa para trocar o cartão.");
  const pre = await updatePreapprovalCard(sub.externalId, cardToken, sub.status === "PAUSED");
  await db.subscription.update({ where: { workspaceId }, data: cardData(card) });
  return applyPreapproval(pre);
}

// Aplica no banco o estado real de uma assinatura buscada na API do Mercado Pago.
// Devolve o plano resultante, ou null se o aviso era de uma assinatura antiga e foi ignorado.
export async function applyPreapproval(pre: Preapproval, now = new Date()): Promise<Plan | null> {
  const workspaceId = pre.external_reference;
  if (!workspaceId) return null;
  const ws = await db.workspace.findUnique({ where: { id: workspaceId }, include: { subscription: true } });
  if (!ws) return null;

  const status = STATUS[pre.status] ?? "PENDING";
  const current = ws.subscription;
  // Aviso de uma assinatura antiga (ex.: link de checkout abandonado que foi substituído).
  // Só a adotamos se ela foi paga; senão, ignoramos para não estragar a assinatura atual.
  if (current && current.externalId !== pre.id && status !== "AUTHORIZED") return null;

  // O fim do período pago só é atualizado enquanto a assinatura está ativa: depois de
  // cancelada, o Mercado Pago ainda pode mostrar uma "próxima cobrança" que não vai acontecer.
  const nextPayment = pre.next_payment_date ? new Date(pre.next_payment_date) : null;
  const paidUntil = status === "AUTHORIZED" ? (nextPayment ?? current?.currentPeriodEnd ?? null) : (current?.currentPeriodEnd ?? null);
  const plan = planFor(status, paidUntil, now);

  await db.$transaction([
    db.subscription.upsert({
      where: { workspaceId },
      create: { workspaceId, externalId: pre.id, status, currentPeriodEnd: paidUntil },
      update: { externalId: pre.id, status, currentPeriodEnd: paidUntil },
    }),
    db.workspace.update({ where: { id: workspaceId }, data: { plan } }),
  ]);
  await onPlanChanged(workspaceId, ws.plan, plan);
  // Cancelou agora, mas continua Pro até o fim do período pago: avisa a data.
  if (status === "CANCELLED" && current?.status !== "CANCELLED" && current?.externalId === pre.id && plan === "PRO")
    await onSubscriptionCancelled(workspaceId, paidUntil);
  return plan;
}

// Webhook "Planos e assinaturas". Nunca confia no corpo do aviso: busca o estado real na API.
export async function handleWebhook(type: string | null | undefined, dataId: string) {
  if (type === "subscription_preapproval") return applyPreapproval(await getPreapproval(dataId));
  if (type === "subscription_authorized_payment") {
    // Cobrança mensal criada/paga/recusada: atualiza a assinatura (próxima cobrança e estado).
    const payment = await getAuthorizedPayment(dataId);
    if (payment.preapproval_id) return applyPreapproval(await getPreapproval(payment.preapproval_id));
  }
  return null;
}

// Reserva para quando o webhook atrasa ou falha: se há um checkout pendente, pergunta à API.
// Devolve o plano atualizado, ou null se não havia nada pendente (ou a API falhou).
export async function refreshPendingSubscription(workspaceId: string) {
  const sub = await db.subscription.findUnique({ where: { workspaceId } });
  if (sub?.status !== "PENDING") return null;
  try {
    return await applyPreapproval(await getPreapproval(sub.externalId));
  } catch (e) {
    console.error("[mercadopago] falha ao conferir assinatura pendente", e);
    return null;
  }
}

// Reserva geral do webhook: confere na API todas as assinaturas em andamento (pendentes ou
// ativas). Pega renovações, falhas de pagamento e cancelamentos feitos pelo lado do Mercado Pago
// mesmo se o aviso não chegar. O worker roda junto com a expiração, de hora em hora.
export async function resyncSubscriptions() {
  const subs = await db.subscription.findMany({
    where: { status: { in: ["PENDING", "AUTHORIZED"] } },
    select: { externalId: true },
  });
  let changed = 0;
  for (const s of subs) {
    try {
      await applyPreapproval(await getPreapproval(s.externalId));
      changed++;
    } catch (e) {
      console.error("[mercadopago] falha ao conferir assinatura", s.externalId, e);
    }
  }
  return changed;
}

// Rebaixa para Grátis quem cancelou e já passou do período pago. O worker roda isso de hora em hora.
export async function expireEndedSubscriptions(now = new Date()) {
  const ended = await db.subscription.findMany({
    where: { status: { not: "AUTHORIZED" }, currentPeriodEnd: { lte: now }, workspace: { plan: "PRO" } },
    select: { workspaceId: true },
  });
  if (!ended.length) return 0;
  const r = await db.workspace.updateMany({ where: { id: { in: ended.map((s) => s.workspaceId) } }, data: { plan: "FREE" } });
  for (const s of ended) await onPlanChanged(s.workspaceId, "PRO", "FREE");
  return r.count;
}

// O que o workspace tem a mais do que o plano Grátis permite (para avisar antes/depois de rebaixar).
// Nada é apagado: só fica bloqueado criar empresas/contas novas até voltar ao limite.
export async function overFreeLimits(workspaceId: string, limits: { maxCompanies: number; maxSocialAccounts: number }) {
  const [companies, accounts] = await Promise.all([
    db.company.count({ where: { workspaceId } }),
    db.socialAccount.count({ where: { company: { workspaceId } } }),
  ]);
  return {
    companies: Math.max(0, companies - limits.maxCompanies),
    accounts: Math.max(0, accounts - limits.maxSocialAccounts),
  };
}
