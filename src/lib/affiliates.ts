// Programa de afiliados: link de indicação, comissões e pagamento do dia 10. Regras em affiliates-shared.ts.
import crypto from "node:crypto";
import { commissionFor, COMMISSION_HOLD_DAYS, isCode, lastPayday, MIN_PAYOUT_CENTS, nextPayday, parseDocument, parsePixKey, slugify } from "./affiliates-shared";
import { decrypt, encrypt } from "./crypto";
import { db } from "./db";
import { getPayment, searchAuthorizedPayments, type AuthorizedPayment, type MpPayment, type Preapproval } from "./mercadopago";
import { onAffiliatePaid, onPayoutsClosed } from "./notify";
import { CYCLE_MONTHS } from "./plans";
import type { Prisma } from "@/generated/prisma/client";
import type { BillingCycle } from "@/generated/prisma/enums";

export class AffiliateError extends Error {}

const isDuplicate = (e: unknown) => (e as { code?: string })?.code === "P2002";

// ---------- Cadastro ----------

export type AffiliateInput = { fullName: string; document: string; pixKey: string };

function validate(input: AffiliateInput) {
  const fullName = input.fullName.trim().replace(/\s+/g, " ").slice(0, 120);
  if (fullName.length < 3) throw new AffiliateError("Informe o nome completo ou a razão social de quem vai receber.");
  const document = parseDocument(input.document);
  if (!document) throw new AffiliateError("CPF ou CNPJ inválido. Confira os números.");
  const pixKey = parsePixKey(input.pixKey);
  if (!pixKey) throw new AffiliateError("Chave Pix inválida. Use CPF, CNPJ, e-mail, celular com DDD ou chave aleatória.");
  return { fullName, documentEnc: encrypt(document), pixKeyEnc: encrypt(pixKey) };
}

export async function joinProgram(user: { id: string; email: string }, input: AffiliateInput & { accepted: boolean }, now = new Date()) {
  if (!input.accepted) throw new AffiliateError("Para participar, aceite o regulamento do programa.");
  const data = validate(input);
  if (await db.affiliate.findUnique({ where: { userId: user.id } })) throw new AffiliateError("Você já participa do programa.");
  const base = slugify(data.fullName.split(" ")[0]) || "indica";
  for (let i = 0; ; i++) {
    const code = `${base}-${crypto.randomBytes(3).toString("hex")}`;
    try {
      return await db.affiliate.create({ data: { ...data, userId: user.id, email: user.email, code, termsAcceptedAt: now } });
    } catch (e) {
      if (!isDuplicate(e)) throw e;
      if (await db.affiliate.findUnique({ where: { userId: user.id } })) throw new AffiliateError("Você já participa do programa.");
      if (i >= 4) throw e;
    }
  }
}

// Dados novos valem para os próximos fechamentos; um pagamento já fechado sai para a chave daquele dia.
export async function updateAffiliate(userId: string, input: AffiliateInput) {
  const { count } = await db.affiliate.updateMany({ where: { userId }, data: validate(input) });
  if (!count) throw new AffiliateError("Você ainda não participa do programa.");
}

export async function changeCode(userId: string, raw: string) {
  const code = raw.trim().toLowerCase();
  if (!isCode(code)) throw new AffiliateError("Use de 3 a 30 letras minúsculas, números ou hífen, sem acentos.");
  try {
    const { count } = await db.affiliate.updateMany({ where: { userId }, data: { code } });
    if (!count) throw new AffiliateError("Você ainda não participa do programa.");
  } catch (e) {
    throw isDuplicate(e) ? new AffiliateError("Esse link já está em uso. Escolha outro.") : e;
  }
}

// ---------- Link e cadastro do cliente ----------

// Afiliado do link, ou null se o código não existe ou está suspenso.
export async function findActiveAffiliate(code: string | null | undefined) {
  const c = code?.trim().toLowerCase();
  if (!c || !isCode(c)) return null;
  return db.affiliate.findFirst({ where: { code: c, suspendedAt: null } });
}

export const countClick = (affiliateId: string) =>
  db.affiliate.update({ where: { id: affiliateId }, data: { clicks: { increment: 1 } } });

// Chamado ao criar a conta. O cookie guarda o id do afiliado (o código pode mudar).
// Nunca derruba o cadastro.
export async function attachReferral(workspaceId: string, affiliateId: string | null | undefined) {
  if (!affiliateId) return false;
  try {
    const affiliate = await db.affiliate.findFirst({ where: { id: affiliateId, suspendedAt: null, userId: { not: null } }, select: { id: true } });
    if (!affiliate) return false;
    await db.referral.create({ data: { affiliateId: affiliate.id, workspaceId } });
    return true;
  } catch (e) {
    console.error("[afiliados] falha ao registrar indicação", e);
    return false;
  }
}

// ---------- Pagamentos dos clientes indicados ----------

type PlanPayment = { ref: string; paymentId: string; cycle: BillingCycle; amountCents: number };

// Registra um pagamento de plano e, se for o caso, cria a comissão. Idempotente (ref único).
async function recordPayment(workspaceId: string, p: PlanPayment, now: Date) {
  if (p.amountCents <= 0) return false;
  const referral = await db.referral.findUnique({ where: { workspaceId }, select: { id: true } });
  if (!referral) return false;
  return db.$transaction(async (tx) => {
    // O update trava a indicação: webhook e worker ao mesmo tempo não contam errado.
    const r = await tx.referral.update({ where: { id: referral.id }, data: { updatedAt: now }, include: { affiliate: true, commission: true } });
    if (await tx.referralPayment.findUnique({ where: { ref: p.ref } })) return false;
    await tx.referralPayment.create({ data: { referralId: r.id, ...p, paidAt: now } });
    if (r.commission || r.affiliate.suspendedAt) return true;
    const monthly = await tx.referralPayment.count({ where: { referralId: r.id, cycle: "MONTHLY" } });
    const amountCents = commissionFor(p.cycle, p.amountCents, monthly);
    if (amountCents > 0)
      await tx.affiliateCommission.create({
        data: {
          affiliateId: r.affiliateId, referralId: r.id, paymentId: p.paymentId, cycle: p.cycle, amountCents,
          availableAt: new Date(now.getTime() + COMMISSION_HOLD_DAYS * 86_400_000),
        },
      });
    return true;
  });
}

// Cobrança da assinatura no cartão (webhook ou conferência do worker). Só conta a que foi paga.
export async function recordCardPayment(p: AuthorizedPayment, pre: Pick<Preapproval, "external_reference" | "auto_recurring">, now = new Date()) {
  if (p.payment?.status !== "approved" || !p.payment.id || !pre.external_reference) return false;
  const amount = Number(p.transaction_amount ?? pre.auto_recurring?.transaction_amount ?? 0);
  const cycle = pre.auto_recurring?.frequency === CYCLE_MONTHS.YEARLY ? "YEARLY" : "MONTHLY";
  return recordPayment(pre.external_reference, { ref: `mp:${p.id}`, paymentId: String(p.payment.id), cycle, amountCents: Math.round(amount * 100) || 0 }, now);
}

export const recordPixPayment = (pix: { id: string; workspaceId: string; externalId: string; months: number; amountCents: number }, now = new Date()) =>
  recordPayment(pix.workspaceId, { ref: `pix:${pix.id}`, paymentId: pix.externalId, cycle: pix.months === CYCLE_MONTHS.YEARLY ? "YEARLY" : "MONTHLY", amountCents: pix.amountCents }, now);

// Reserva dos avisos, de hora em hora: pagamentos dos indicados que ainda não geraram comissão.
export async function resyncReferralPayments(now = new Date()) {
  const workspace = { referral: { is: { commission: { is: null } } } };
  const [subs, pix] = await Promise.all([
    db.subscription.findMany({ where: { status: { not: "CANCELLED" }, workspace }, select: { externalId: true, workspaceId: true, cycle: true } }),
    db.pixPayment.findMany({ where: { status: "APPROVED", xCredits: 0, workspace }, orderBy: { paidAt: "asc" } }),
  ]);
  let n = 0;
  for (const p of pix) if (await recordPixPayment(p, now)) n++;
  for (const s of subs) {
    try {
      const { results } = await searchAuthorizedPayments(s.externalId);
      const pre = { external_reference: s.workspaceId, auto_recurring: { frequency: CYCLE_MONTHS[s.cycle] } };
      // Da mais antiga para a mais nova: a segunda mensalidade é a que vale.
      for (const p of [...results].sort((a, b) => Number(a.id) - Number(b.id))) if (await recordCardPayment(p, pre, now)) n++;
    } catch (e) {
      console.error("[afiliados] falha ao conferir cobranças", s.externalId, e);
    }
  }
  return n;
}

// ---------- Comissões ----------

const LOST: MpPayment["status"][] = ["refunded", "charged_back", "cancelled", "rejected"];

// Cancela uma comissão ainda não paga. Se já estava num pagamento em aberto, desconta dele.
async function cancelIn(tx: Prisma.TransactionClient, id: string, reason: string) {
  // Trava a comissão antes de ler, para não cruzar com o fechamento do dia 10.
  await tx.affiliateCommission.updateMany({ where: { id }, data: { updatedAt: new Date() } });
  const c = await tx.affiliateCommission.findUnique({ where: { id }, include: { payout: true } });
  if (!c || c.status === "CANCELLED") return false;
  if (c.payout) {
    // O update condicional trava o pagamento: se ele acabou de ser marcado como pago, nada muda.
    const { count } = await tx.affiliatePayout.updateMany({ where: { id: c.payout.id, status: "OPEN" }, data: { amountCents: { decrement: c.amountCents } } });
    if (!count) return false;
  }
  await tx.affiliateCommission.update({ where: { id }, data: { status: "CANCELLED", cancelReason: reason.slice(0, 200), payoutId: null } });
  if (c.payout) await tx.affiliatePayout.deleteMany({ where: { id: c.payout.id, status: "OPEN", commissions: { none: {} } } });
  return true;
}

export async function cancelCommission(id: string, reason: string) {
  if (!(await db.$transaction((tx) => cancelIn(tx, id, reason))))
    throw new AffiliateError("Esta comissão já foi paga ou cancelada.");
}

// Pagamento devolvido ao cliente: a comissão ainda não paga é cancelada.
export async function cancelCommissionByPayment(paymentId: string) {
  const list = await db.affiliateCommission.findMany({ where: { paymentId, status: { not: "CANCELLED" } }, select: { id: true } });
  for (const c of list) await db.$transaction((tx) => cancelIn(tx, c.id, "Pagamento devolvido ao cliente"));
  return list.length;
}

// Passados os 7 dias, confere no Mercado Pago se o cliente não pediu o dinheiro de volta e libera.
export async function releaseCommissions(now = new Date()) {
  const due = await db.affiliateCommission.findMany({ where: { status: "PENDING", availableAt: { lte: now } }, select: { id: true, paymentId: true } });
  let n = 0;
  for (const c of due) {
    try {
      const { status } = await getPayment(c.paymentId);
      if (status === "approved")
        n += (await db.affiliateCommission.updateMany({ where: { id: c.id, status: "PENDING" }, data: { status: "AVAILABLE" } })).count;
      else if (LOST.includes(status)) await cancelCommissionByPayment(c.paymentId);
      // Outros estados (ex.: em disputa): continua esperando e confere de novo na próxima hora.
    } catch (e) {
      console.error("[afiliados] falha ao conferir pagamento", c.paymentId, e);
    }
  }
  return n;
}

// ---------- Pagamento do dia 10 ----------

// Fecha os pagamentos do dia 10 mais recente: soma as comissões liberadas até ele e, com R$ 100 ou
// mais, cria um pagamento em aberto. Roda de hora em hora: se o worker estava parado no dia 10, fecha
// depois. Quem não chegou ao mínimo continua acumulando.
export async function closePayouts(now = new Date()) {
  const dueDate = lastPayday(now);
  const ready = { status: "AVAILABLE" as const, payoutId: null, availableAt: { lte: dueDate } };
  const groups = await db.affiliateCommission.groupBy({ by: ["affiliateId"], where: { ...ready, affiliate: { suspendedAt: null } }, _sum: { amountCents: true } });
  let n = 0, total = 0;
  for (const g of groups) {
    if ((g._sum.amountCents ?? 0) < MIN_PAYOUT_CENTS) continue;
    try {
      const amount = await db.$transaction(async (tx) => {
        const affiliate = await tx.affiliate.findUniqueOrThrow({ where: { id: g.affiliateId } });
        const payout = await tx.affiliatePayout.create({ data: { affiliateId: affiliate.id, dueDate, amountCents: 0, pixKeyEnc: affiliate.pixKeyEnc } });
        await tx.affiliateCommission.updateMany({ where: { ...ready, affiliateId: affiliate.id }, data: { payoutId: payout.id } });
        const sum = (await tx.affiliateCommission.aggregate({ where: { payoutId: payout.id }, _sum: { amountCents: true } }))._sum.amountCents ?? 0;
        if (sum < MIN_PAYOUT_CENTS) throw new AffiliateError("Saldo mudou durante o fechamento");
        await tx.affiliatePayout.update({ where: { id: payout.id }, data: { amountCents: sum } });
        return sum;
      });
      n++;
      total += amount;
    } catch (e) {
      // Já há um pagamento deste dia 10 (comissão liberada com atraso): fica para o próximo mês.
      if (!isDuplicate(e)) console.error("[afiliados] falha ao fechar pagamento", g.affiliateId, e);
    }
  }
  if (n) await onPayoutsClosed(n, total / 100);
  return n;
}

export async function markPayoutPaid(id: string, now = new Date()) {
  const { count } = await db.affiliatePayout.updateMany({ where: { id, status: "OPEN" }, data: { status: "PAID", paidAt: now } });
  if (!count) throw new AffiliateError("Este pagamento já foi marcado como pago ou não existe mais.");
  const p = await db.affiliatePayout.findUniqueOrThrow({ where: { id }, include: { affiliate: true } });
  await onAffiliatePaid({ email: p.affiliate.email, name: p.affiliate.fullName }, p.amountCents / 100);
  return p;
}

export async function setAffiliateSuspended(id: string, suspended: boolean, now = new Date()) {
  return db.affiliate.update({ where: { id }, data: { suspendedAt: suspended ? now : null } });
}

// ---------- Telas ----------

type CommissionRow = { status: string; amountCents: number; payout: { status: string } | null };
export function balances(commissions: CommissionRow[]) {
  const sum = (f: (c: CommissionRow) => boolean) => commissions.filter(f).reduce((s, c) => s + c.amountCents, 0);
  return {
    waiting: sum((c) => c.status === "PENDING"),
    available: sum((c) => c.status === "AVAILABLE" && !c.payout),
    paying: sum((c) => c.payout?.status === "OPEN"), // fechado no dia 10, Pix ainda não feito
    paid: sum((c) => c.payout?.status === "PAID"),
  };
}

export async function affiliateDashboard(userId: string, now = new Date()) {
  const a = await db.affiliate.findUnique({
    where: { userId },
    include: {
      commissions: { select: { status: true, amountCents: true, payout: { select: { status: true } } } },
      payouts: { orderBy: { dueDate: "desc" }, take: 24 },
      referrals: {
        orderBy: { createdAt: "desc" }, take: 100,
        include: {
          commission: { include: { payout: { select: { status: true } } } },
          _count: { select: { payments: true } },
          workspace: { select: { memberships: { where: { role: "OWNER" }, take: 1, select: { user: { select: { name: true } } } } } },
        },
      },
      _count: { select: { referrals: true } },
    },
  });
  if (!a) return null;
  return { ...a, pixKey: decrypt(a.pixKeyEnc), document: decrypt(a.documentEnc), balance: balances(a.commissions), nextPayday: nextPayday(now) };
}

export async function adminAffiliates(now = new Date()) {
  const [affiliates, open, paid, commissions] = await Promise.all([
    db.affiliate.findMany({
      orderBy: { createdAt: "desc" }, take: 200,
      include: {
        commissions: { select: { status: true, amountCents: true, payout: { select: { status: true } } } },
        _count: { select: { referrals: true } },
      },
    }),
    db.affiliatePayout.findMany({ where: { status: "OPEN" }, orderBy: { dueDate: "asc" }, include: { affiliate: true, _count: { select: { commissions: true } } } }),
    db.affiliatePayout.findMany({ where: { status: "PAID" }, orderBy: { paidAt: "desc" }, take: 20, include: { affiliate: { select: { fullName: true, email: true } } } }),
    db.affiliateCommission.findMany({
      where: { status: { not: "CANCELLED" }, OR: [{ payoutId: null }, { payout: { status: "OPEN" } }] },
      orderBy: { createdAt: "desc" }, take: 200,
      include: {
        affiliate: { select: { fullName: true, email: true } },
        referral: { select: { workspace: { select: { memberships: { where: { role: "OWNER" }, take: 1, select: { user: { select: { id: true, email: true } } } } } } } },
      },
    }),
  ]);
  return {
    affiliates: affiliates.map((a) => ({ ...a, balance: balances(a.commissions) })),
    open: open.map((p) => ({ ...p, pixKey: decrypt(p.pixKeyEnc), document: decrypt(p.affiliate.documentEnc) })),
    paid, commissions, nextPayday: nextPayday(now),
  };
}
