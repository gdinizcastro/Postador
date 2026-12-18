// Plano pago por Pix: cobrança avulsa de 1 mês (ou 12, no anual) (Pix não renova sozinho no Mercado Pago).
// O período pago fica em Workspace.pixPaidUntil; 3 dias antes de vencer o dono recebe um e-mail
// convidando a renovar. Sem renovar, a conta fica sem plano (nada é apagado).
import crypto from "node:crypto";
import { db } from "./db";
import { BillingError, carryOver, DEFAULT_CHOICE, planFor, type PlanChoice } from "./billing";
import { createPixPayment, getPayment, type MpPayment } from "./mercadopago";
import { onPixPaid, onPixRenewalDue, onPlanChanged } from "./notify";
import { CYCLE_MONTHS, priceOf, TIERS } from "./plans";
import { activePromo, promoPrice } from "./promo";
import type { PixStatus, PlanTier } from "@/generated/prisma/enums";

export const PIX_PREFIX = "pix:"; // external_reference = "pix:<id da cobrança>"
export const PIX_EXPIRES_MIN = 60; // o QR Code vale 1 hora (o Mercado Pago aceita de 30 min a 30 dias)
export const PIX_REMINDER_DAYS = 3;

const addMonths = (d: Date, n: number) => {
  const r = new Date(d);
  r.setMonth(r.getMonth() + n);
  return r;
};
const latest = (...ds: (Date | null | undefined)[]) =>
  ds.reduce<Date | null>((a, d) => (d && (!a || d > a) ? d : a), null);

const MP_STATUS: Partial<Record<MpPayment["status"], PixStatus>> = {
  approved: "APPROVED", authorized: "APPROVED",
  rejected: "EXPIRED", cancelled: "EXPIRED",
  refunded: "REFUNDED", charged_back: "REFUNDED",
};

export const pixDescription = (c: PlanChoice) =>
  `Postador.site ${TIERS[c.tier].label} - ${c.cycle === "YEARLY" ? "12 meses (anual)" : "1 mês"}`;

// Gera (ou reaproveita, se ainda vale e é do mesmo plano) a cobrança Pix do plano escolhido.
export async function createPixCharge(workspaceId: string, payer: { email: string; name?: string | null }, now = new Date(), choice: PlanChoice = DEFAULT_CHOICE) {
  const months = CYCLE_MONTHS[choice.cycle];
  const ws = await db.workspace.findUniqueOrThrow({ where: { id: workspaceId }, include: { subscription: true } });
  const sub = ws.subscription;
  if (sub?.status === "AUTHORIZED")
    throw new BillingError("Você já tem a assinatura no cartão, que renova sozinha. Para pagar com Pix, cancele a do cartão em Meus dados.");
  const open = await db.pixPayment.findFirst({
    where: { workspaceId, status: "PENDING", tier: choice.tier, months, expiresAt: { gt: new Date(now.getTime() + 10 * 60_000) } },
    orderBy: { createdAt: "desc" },
  });
  // Oferta com desconto: cada mês pago com Pix gasta 1 mês da oferta (descontado quando o Pix é pago).
  // A oferta (50% off nos primeiros meses) só vale para o Pro mensal.
  const promo = choice.tier === "PRO" && choice.cycle === "MONTHLY" ? activePromo(ws) : null;
  // Uma cobrança aberta só é reaproveitada se o valor ainda está certo (com ou sem a oferta).
  if (open && open.promo === !!promo) return open;

  const id = crypto.randomUUID();
  const amount = promo ? promoPrice(promo) : priceOf(choice.tier, choice.cycle);
  const expiresAt = new Date(now.getTime() + PIX_EXPIRES_MIN * 60_000);
  const p = await createPixPayment({
    amount, description: `${pixDescription(choice)}${promo ? ` (${promo.percentOff}% off)` : ""}`, email: payer.email,
    firstName: payer.name?.split(" ")[0], externalReference: `${PIX_PREFIX}${id}`, expiresAt, idempotencyKey: id,
  });
  const t = p.point_of_interaction?.transaction_data;
  if (!t?.qr_code || !t.qr_code_base64) throw new Error("Mercado Pago não devolveu o QR Code do Pix");
  return db.pixPayment.create({
    data: {
      id, workspaceId, externalId: String(p.id), amountCents: Math.round(amount * 100), months, tier: choice.tier, promo: !!promo,
      qrCode: t.qr_code, qrCodeBase64: t.qr_code_base64, ticketUrl: t.ticket_url ?? null, expiresAt,
    },
  });
}

// Aplica o estado real de um pagamento (buscado na API). Aprovado: soma os meses do plano a partir
// do que já estiver pago (ou do fim do teste grátis do Pro). Trocando de plano, os dias que sobram
// são convertidos pelo preço. Idempotente: um aviso repetido não soma de novo.
export async function applyPixPayment(p: MpPayment, now = new Date()) {
  const ref = p.external_reference ?? "";
  if (!ref.startsWith(PIX_PREFIX)) return null;
  const pix = await db.pixPayment.findUnique({ where: { id: ref.slice(PIX_PREFIX.length) } });
  if (!pix || pix.externalId !== String(p.id)) return null;
  const status = MP_STATUS[p.status];
  if (!status || status === pix.status) return pix;

  if (status !== "APPROVED") {
    // Recusado/expirado/estornado. Estorno de um Pix já aplicado não tira o período sozinho: é caso
    // raro e manual (o dono decide pelo painel de administração).
    return db.pixPayment.update({ where: { id: pix.id }, data: { status } });
  }
  if (pix.status === "APPROVED") return pix;

  const ws = await db.workspace.findUniqueOrThrow({ where: { id: pix.workspaceId }, include: { subscription: true } });
  const start = pixPeriodStart(ws, pix.tier, now);
  const periodEnd = addMonths(start, pix.months);
  const [updated] = await db.$transaction([
    db.pixPayment.update({ where: { id: pix.id }, data: { status: "APPROVED", paidAt: now, periodEnd } }),
    db.workspace.update({
      where: { id: ws.id },
      data: { plan: "PRO", tier: pix.tier, pixPaidUntil: periodEnd, ...(pix.promo && ws.promoMonthsLeft > 0 ? { promoMonthsLeft: { decrement: 1 } } : {}) },
    }),
  ]);
  await onPixPaid(ws.id, ws.plan, periodEnd, pix.tier, pix.amountCents / 100);
  return updated;
}

type WsForPix = { plan: string; tier: PlanTier; trialEndsAt: Date | null; pixPaidUntil: Date | null; subscription: { currentPeriodEnd: Date | null } | null };
// Onde começa o período pago agora: no fim do que já está pago (convertido, se trocar de plano) ou
// no fim do teste grátis do Pro. O Pro + IA pago durante um teste começa na hora.
export function pixPeriodStart(ws: WsForPix, tier: PlanTier, now = new Date()) {
  const paid = latest(ws.pixPaidUntil, ws.plan === "PRO" ? ws.subscription?.currentPeriodEnd : null);
  if (ws.plan === "PRO" && paid && paid > now) return carryOver(paid, ws.tier, tier, now);
  if (ws.plan === "TRIAL" && tier === "PRO") return latest(now, ws.trialEndsAt)!;
  return now;
}

// Confere na API uma cobrança pendente (tela do QR Code e reserva do webhook).
export async function refreshPixPayment(pixId: string, now = new Date()) {
  const pix = await db.pixPayment.findUnique({ where: { id: pixId } });
  if (!pix || pix.status !== "PENDING") return pix;
  const updated = await applyPixPayment(await getPayment(pix.externalId), now);
  // Passou da validade e o Mercado Pago ainda diz pendente: trata como expirada.
  if (updated?.status === "PENDING" && updated.expiresAt < new Date(now.getTime() - 10 * 60_000))
    return db.pixPayment.update({ where: { id: pix.id }, data: { status: "EXPIRED" } });
  return updated ?? pix;
}

// De hora em hora: confere as cobranças pendentes recentes (caso o aviso não chegue).
export async function resyncPixPayments(now = new Date()) {
  const pending = await db.pixPayment.findMany({ where: { status: "PENDING" }, select: { id: true } });
  let n = 0;
  for (const p of pending) {
    try {
      await refreshPixPayment(p.id, now);
      n++;
    } catch (e) {
      console.error("[pix] falha ao conferir cobrança", p.id, e);
    }
  }
  return n;
}

// Pix vencido sem renovar: tira o Pro (a não ser que haja cartão ativo ou dias pagos no cartão).
export async function expirePixPeriods(now = new Date()) {
  const ended = await db.workspace.findMany({
    where: { plan: "PRO", pixPaidUntil: { lte: now } },
    include: { subscription: true },
  });
  let n = 0;
  for (const w of ended) {
    const sub = w.subscription;
    if (sub?.status === "AUTHORIZED" || (sub?.currentPeriodEnd && sub.currentPeriodEnd > now)) continue;
    const plan = planFor("CANCELLED", null, now, w.trialEndsAt);
    await db.workspace.update({ where: { id: w.id }, data: { plan } });
    await onPlanChanged(w.id, "PRO", plan);
    n++;
  }
  return n;
}

// E-mail 3 dias antes do vencimento do Pix convidando a renovar (uma vez por período pago).
export async function sendPixReminders(now = new Date()) {
  const due = await db.workspace.findMany({
    where: {
      plan: "PRO",
      pixPaidUntil: { gt: now, lte: new Date(now.getTime() + PIX_REMINDER_DAYS * 86_400_000) },
      NOT: { subscription: { is: { status: "AUTHORIZED" } } },
    },
    select: { id: true, pixPaidUntil: true, pixReminderSentFor: true },
  });
  let n = 0;
  for (const w of due) {
    if (w.pixReminderSentFor?.getTime() === w.pixPaidUntil!.getTime()) continue;
    await db.workspace.update({ where: { id: w.id }, data: { pixReminderSentFor: w.pixPaidUntil } });
    await onPixRenewalDue(w.id, w.pixPaidUntil!);
    n++;
  }
  return n;
}
