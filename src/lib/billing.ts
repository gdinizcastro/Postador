// Regras de cobrança: liga o estado da assinatura no Mercado Pago ao plano do workspace.
import { recordCardPayment } from "./affiliates";
import { db } from "./db";
import { onPlanChanged, onSubscriptionCancelled, onTrialEndingSoon } from "./notify";
import { cancelPreapproval, createProSubscription, createProSubscriptionCheckout, getAuthorizedPayment, getPreapproval, updatePreapprovalAmount, updatePreapprovalCard, type Charge, type PlanChoice, type Preapproval } from "./mercadopago";
import { AGENCY_ENABLED, priceOf, TIERS, TRIAL_DAYS, trialEnd } from "./plans";
import { promoFor, promoPeriod, promoPrice } from "./promo";
import type { BillingCycle, Plan, PlanTier, SubscriptionStatus } from "@/generated/prisma/enums";

export type { PlanChoice };
export const DEFAULT_CHOICE: PlanChoice = { tier: "PRO", cycle: "MONTHLY" };

export const STATUS: Record<Preapproval["status"], SubscriptionStatus> = {
  pending: "PENDING", authorized: "AUTHORIZED", paused: "PAUSED", cancelled: "CANCELLED",
};

// Pro enquanto a assinatura está autorizada. Cancelada (ou pausada, ou trocando de cartão):
// continua Pro até o fim do período já pago (currentPeriodEnd). Depois disso, se ainda está no
// teste grátis volta ao teste; senão vai para o plano Grátis (FREE).
// pixPaidUntil: Pro pago por Pix (avulso), que vale junto com o cartão.
export function planFor(status: SubscriptionStatus, paidUntil: Date | null, now = new Date(), trialEndsAt?: Date | null, pixPaidUntil?: Date | null): Plan {
  if (status === "AUTHORIZED") return "PRO";
  if (paidUntil && paidUntil > now) return "PRO";
  if (pixPaidUntil && pixPaidUntil > now) return "PRO";
  return trialEndsAt && trialEndsAt > now ? "TRIAL" : "FREE";
}

// Data da 1ª cobrança ao assinar: adia para o fim do período já pago (cancelou mas tem dias
// pagos) ou para o fim do teste grátis (assinou durante o teste: os dias de teste continuam
// grátis). No Grátis ou sem plano, cobra na hora: senão o Mercado Pago mostra os dias como "grátis".
// Trocando de plano com dias pagos, os dias que sobram são convertidos pelo preço (ver carryOver).
// O Pro + IA assinado durante um teste é cobrado na hora (a IA tem custo por uso).
export function deferredStartDate(plan: Plan, paidUntil: Date | null | undefined, now = new Date(), trialEndsAt?: Date | null,
  tier: PlanTier = "PRO", currentTier: PlanTier = "PRO") {
  if (plan === "PRO" && paidUntil && paidUntil > now) return carryOver(paidUntil, currentTier, tier, now);
  if (plan === "TRIAL" && tier === "PRO" && trialEndsAt && trialEndsAt > now) return trialEndsAt;
  return undefined;
}

// Converte os dias pagos de um plano em dias do outro, pelo preço: 10 dias de Pro valem cerca de
// 2,5 dias de Pro + IA (e o contrário). No mesmo plano, nada muda.
export function carryOver(paidUntil: Date, fromTier: PlanTier, toTier: PlanTier, now = new Date()) {
  if (fromTier === toTier || paidUntil <= now) return paidUntil;
  const ratio = TIERS[fromTier].priceBRL / TIERS[toTier].priceBRL;
  return new Date(now.getTime() + Math.round((paidUntil.getTime() - now.getTime()) * ratio));
}

// Fim do que já está pago, somando cartão e Pix.
export const paidUntilOf = (card?: Date | null, pix?: Date | null) =>
  card && pix ? (card > pix ? card : pix) : (card ?? pix ?? null);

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

const addMonths = (d: Date, n: number) => {
  const r = new Date(d);
  r.setMonth(r.getMonth() + n);
  return r;
};

// Folga depois da última cobrança com desconto antes de voltar ao preço cheio pela data
// (reserva para quando o Mercado Pago não informa quantas cobranças já foram pagas).
const PROMO_GRACE_DAYS = 5;

// Assinatura nova: valor da cobrança (com o desconto da oferta, se houver) e os dados da oferta.
// Cada oferta só vale para o plano dela, no mensal (ver promoFor).
function newSubscriptionTerms(ws: { promoCode: string | null; promoMonthsLeft: number }, startDate: Date | undefined, choice: PlanChoice, now = new Date()) {
  const promo = promoFor(ws, choice);
  if (!promo) return { charge: undefined as Charge | undefined, promoMonths: 0, promoFullPriceAt: null as Date | null };
  const months = promo.monthsLeft;
  return {
    charge: { amount: promoPrice(promo), reason: `Postador.site ${TIERS[choice.tier].label} (${promo.percentOff}% off ${promoPeriod(months)})` },
    promoMonths: months,
    // A última cobrança com desconto é a de número "months" (a 1ª é em startDate ou hoje).
    promoFullPriceAt: new Date(addMonths(startDate ?? now, months - 1).getTime() + PROMO_GRACE_DAYS * 86_400_000),
  };
}

// Assina o Pro com cartão (checkout transparente). cardToken vem do formulário do Mercado Pago
// no navegador. Erros do Mercado Pago sobem como MercadoPagoError (ver cardErrorMessage).
// Com assinatura ativa, só dá para trocar de plano (ou de mensal para anual): a nova assinatura
// começa com os dias que sobraram convertidos e a antiga é cancelada logo depois.
export async function subscribeWithCard(workspaceId: string, payerEmail: string, cardToken: string, card?: CardInfo, choice: PlanChoice = DEFAULT_CHOICE) {
  const ws = await db.workspace.findUniqueOrThrow({ where: { id: workspaceId }, include: { subscription: true } });
  const sub = ws.subscription;
  if (sub?.status === "AUTHORIZED" && sub.tier === choice.tier && sub.cycle === choice.cycle)
    throw new BillingError(`Sua assinatura do ${TIERS[choice.tier].label} já está ativa.`);
  // Quem cancelou mas ainda tem dias pagos só começa a pagar de novo quando eles acabarem.
  const start = firstChargeDate(ws, choice);
  const { charge, ...promo } = newSubscriptionTerms(ws, start, choice);
  const pre = await createProSubscription(workspaceId, payerEmail, cardToken, start, choice, charge);
  // A assinatura anterior (checkout pela metade, ou o plano antigo numa troca) é cancelada.
  if (sub && sub.externalId !== pre.id && (sub.status === "PENDING" || sub.status === "AUTHORIZED" || sub.status === "PAUSED"))
    await cancelPreapproval(sub.externalId).catch((e) => console.error("[mercadopago] falha ao cancelar a assinatura anterior", sub.externalId, e));
  await db.subscription.upsert({
    where: { workspaceId },
    create: { workspaceId, externalId: pre.id, status: "PENDING", tier: choice.tier, cycle: choice.cycle, ...cardData(card), ...promo },
    update: { externalId: pre.id, status: "PENDING", tier: choice.tier, cycle: choice.cycle, ...cardData(card), ...promo },
  });
  return applyPreapproval(pre);
}

type WsForStart = { plan: Plan; tier: PlanTier; trialEndsAt: Date | null; pixPaidUntil: Date | null; subscription: { currentPeriodEnd: Date | null } | null };
// Data da 1ª cobrança para o plano escolhido (undefined = cobra hoje).
export const firstChargeDate = (ws: WsForStart, choice: PlanChoice, now = new Date()) =>
  deferredStartDate(ws.plan, paidUntilOf(ws.subscription?.currentPeriodEnd, ws.pixPaidUntil), now, ws.trialEndsAt, choice.tier, ws.tier);

// Pagar com a conta Mercado Pago: cria a assinatura pendente e devolve o link do Mercado Pago.
// O Pro é liberado quando o Mercado Pago avisa (webhook) ou quando a tela Plano confere a API.
// (Só para quem ainda não tem assinatura ativa: na troca de plano o cartão é digitado no site.)
export async function subscribeWithMpAccount(workspaceId: string, payerEmail: string, choice: PlanChoice = DEFAULT_CHOICE) {
  const ws = await db.workspace.findUniqueOrThrow({ where: { id: workspaceId }, include: { subscription: true } });
  const sub = ws.subscription;
  if (sub?.status === "AUTHORIZED") throw new BillingError("Você já tem uma assinatura ativa. Para trocar de plano, use o cartão de crédito.");
  const start = firstChargeDate(ws, choice);
  const { charge, ...promo } = newSubscriptionTerms(ws, start, choice);
  const pre = await createProSubscriptionCheckout(workspaceId, payerEmail, start, choice, charge);
  if (sub?.status === "PENDING" && sub.externalId !== pre.id) await cancelPreapproval(sub.externalId).catch(() => {});
  await db.subscription.upsert({
    where: { workspaceId },
    create: { workspaceId, externalId: pre.id, status: "PENDING", tier: choice.tier, cycle: choice.cycle, ...cardData(), ...promo },
    update: { externalId: pre.id, status: "PENDING", tier: choice.tier, cycle: choice.cycle, ...cardData(), ...promo },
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
  const plan = planFor(status, paidUntil, now, ws.trialEndsAt, ws.pixPaidUntil);

  // Assinatura ativa define o plano pago (Pro ou Pro + IA). Uma assinatura antiga adotada aqui
  // mantém o plano que já estava registrado.
  const tier = status === "AUTHORIZED" && current ? current.tier : undefined;
  await db.$transaction([
    db.subscription.upsert({
      where: { workspaceId },
      create: { workspaceId, externalId: pre.id, status, currentPeriodEnd: paidUntil },
      update: { externalId: pre.id, status, currentPeriodEnd: paidUntil },
    }),
    db.workspace.update({
      where: { id: workspaceId },
      // Assinatura com a oferta ativada: os meses de desconto passam a valer só nela (não sobram para o Pix).
      data: { plan, ...(tier ? { tier } : {}), ...(status === "AUTHORIZED" && current?.externalId === pre.id && current.promoMonths > 0 ? { promoMonthsLeft: 0 } : {}) },
    }),
  ]);
  if (current?.externalId === pre.id) await endPromoIfDone(pre, current, status, now);
  await onPlanChanged(workspaceId, ws.plan, plan);
  // Cancelou agora, mas continua Pro até o fim do período pago: avisa a data.
  if (status === "CANCELLED" && current?.status !== "CANCELLED" && current?.externalId === pre.id && plan === "PRO")
    await onSubscriptionCancelled(workspaceId, paidUntil);
  return plan;
}

// Fim do desconto da oferta: depois das cobranças com desconto, as próximas voltam ao preço cheio.
// Usa o resumo do Mercado Pago (cobranças já pagas) e, se ele não vier, a data de reserva.
// Falha aqui não pode derrubar o webhook: o worker tenta de novo na próxima hora.
async function endPromoIfDone(
  pre: Preapproval,
  sub: { workspaceId: string; tier: PlanTier; cycle: BillingCycle; promoMonths: number; promoFullPriceAt: Date | null },
  status: SubscriptionStatus,
  now: Date,
) {
  if (sub.promoMonths <= 0 || (status !== "AUTHORIZED" && status !== "PAUSED")) return;
  const charged = pre.summarized?.charged_quantity;
  const done = (typeof charged === "number" && charged >= sub.promoMonths) || (!!sub.promoFullPriceAt && sub.promoFullPriceAt <= now);
  if (!done) return;
  try {
    await updatePreapprovalAmount(pre.id, priceOf(sub.tier, sub.cycle));
    await db.subscription.update({ where: { workspaceId: sub.workspaceId }, data: { promoMonths: 0, promoFullPriceAt: null } });
  } catch (e) {
    console.error("[mercadopago] falha ao voltar a assinatura ao preço cheio", pre.id, e);
  }
}

// Webhook "Planos e assinaturas". Nunca confia no corpo do aviso: busca o estado real na API.
export async function handleWebhook(type: string | null | undefined, dataId: string) {
  if (type === "subscription_preapproval") return applyPreapproval(await getPreapproval(dataId));
  if (type === "subscription_authorized_payment") {
    // Cobrança mensal criada/paga/recusada: atualiza a assinatura (próxima cobrança e estado).
    const payment = await getAuthorizedPayment(dataId);
    if (payment.preapproval_id) {
      const pre = await getPreapproval(payment.preapproval_id);
      const plan = await applyPreapproval(pre);
      await recordCardPayment(payment, pre); // comissão de afiliado, se o cliente foi indicado
      return plan;
    }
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

// Tira o Pro de quem cancelou e já passou do período pago (volta ao teste, se ainda estiver nele,
// ou vai para o Grátis). O worker roda isso de hora em hora.
export async function expireEndedSubscriptions(now = new Date()) {
  const ended = await db.subscription.findMany({
    // Quem ainda tem dias pagos por Pix continua Pro (o Pix vence pelo próprio prazo).
    where: { status: { not: "AUTHORIZED" }, currentPeriodEnd: { lte: now },
      workspace: { plan: "PRO", OR: [{ pixPaidUntil: null }, { pixPaidUntil: { lte: now } }] } },
    select: { workspaceId: true, workspace: { select: { trialEndsAt: true } } },
  });
  for (const s of ended) {
    const plan = planFor("CANCELLED", null, now, s.workspace.trialEndsAt);
    await db.workspace.update({ where: { id: s.workspaceId }, data: { plan } });
    await onPlanChanged(s.workspaceId, "PRO", plan);
  }
  return ended.length;
}

// Fim do teste grátis: quem não assinou vai para o plano Grátis. Nada é apagado; o que passa dos limites
// dele (redes e agendamentos) fica retido até a pessoa assinar (ver limits.ts).
export async function expireTrials(now = new Date()) {
  const ended = await db.workspace.findMany({
    where: { plan: "TRIAL", OR: [{ trialEndsAt: null }, { trialEndsAt: { lte: now } }] },
    select: { id: true },
  });
  for (const w of ended) {
    await db.workspace.update({ where: { id: w.id }, data: { plan: "FREE" } });
    await onPlanChanged(w.id, "TRIAL", "FREE");
  }
  return ended.length;
}

// Teste grátis do Pro + IA: 7 dias, uma vez por conta, para quem está no teste grátis.
// Depois dele, a conta volta ao teste do Pro até o fim do teste original (se ainda houver dias).
export async function startAiTrial(workspaceId: string, now = new Date()) {
  const ws = await db.workspace.findUniqueOrThrow({ where: { id: workspaceId } });
  if (ws.aiTrialEndsAt) throw new BillingError("O teste grátis do Pro + IA já foi usado nesta conta.");
  if (ws.plan !== "TRIAL") throw new BillingError("O teste grátis do Pro + IA é para quem ainda está no teste grátis.");
  const aiTrialEndsAt = trialEnd(now, TRIAL_DAYS.PRO_AI);
  const trialEndsAt = ws.trialEndsAt && ws.trialEndsAt > aiTrialEndsAt ? ws.trialEndsAt : aiTrialEndsAt;
  return db.workspace.update({ where: { id: workspaceId }, data: { aiTrialEndsAt, trialEndsAt, trialReminderSentAt: trialEndsAt.getTime() === ws.trialEndsAt?.getTime() ? ws.trialReminderSentAt : null } });
}

// Teste grátis do Agência: 3 dias, uma vez por conta, para quem está no teste grátis.
// Enquanto vale, passa por cima do teste do Pro + IA; depois a conta volta ao teste que ainda restar.
export async function startAgencyTrial(workspaceId: string, now = new Date()) {
  const ws = await db.workspace.findUniqueOrThrow({ where: { id: workspaceId } });
  if (!AGENCY_ENABLED) throw new BillingError("O plano Agência ainda não está disponível.");
  if (ws.agencyTrialEndsAt) throw new BillingError("O teste grátis do Agência já foi usado nesta conta.");
  if (ws.plan !== "TRIAL") throw new BillingError("O teste grátis do Agência é para quem ainda está no teste grátis.");
  const agencyTrialEndsAt = trialEnd(now, TRIAL_DAYS.AGENCY);
  const trialEndsAt = ws.trialEndsAt && ws.trialEndsAt > agencyTrialEndsAt ? ws.trialEndsAt : agencyTrialEndsAt;
  return db.workspace.update({ where: { id: workspaceId }, data: { agencyTrialEndsAt, trialEndsAt, trialReminderSentAt: trialEndsAt.getTime() === ws.trialEndsAt?.getTime() ? ws.trialReminderSentAt : null } });
}

// Aviso por e-mail quando faltam 3 dias (ou menos) para o teste acabar. Uma vez por conta.
export const TRIAL_REMINDER_DAYS = 3;
export async function sendTrialReminders(now = new Date()) {
  const soon = await db.workspace.findMany({
    where: {
      plan: "TRIAL",
      trialReminderSentAt: null,
      trialEndsAt: { gt: now, lte: new Date(now.getTime() + TRIAL_REMINDER_DAYS * 86_400_000) },
    },
    select: { id: true, trialEndsAt: true },
  });
  for (const w of soon) {
    await db.workspace.update({ where: { id: w.id }, data: { trialReminderSentAt: now } });
    await onTrialEndingSoon(w.id, w.trialEndsAt!);
  }
  return soon.length;
}
