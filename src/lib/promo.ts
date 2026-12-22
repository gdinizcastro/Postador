// Ofertas com desconto: PRO50 no Pro (página de anúncios do Google Ads em /oferta) e o cupom IA20 no
// Pro + IA (landing page /pro-ia). Cada oferta vale só para o plano dela (`tier`), no mensal.
// Para mudar o desconto ou quantos meses ele dura, basta editar PROMOS.
// A pessoa chega pela página, cria a conta (teste grátis normal de 14 dias) e a oferta fica
// guardada no workspace. Ao assinar, os primeiros meses saem com desconto:
// - cartão: a assinatura do Mercado Pago é criada com o valor com desconto e, depois das
//   cobranças da oferta, o valor volta ao preço cheio (applyPreapproval / worker);
// - Pix: cada mês pago com Pix gasta 1 mês da oferta.
import { db } from "./db";
import { formatBRL, TIERS } from "./plans";
import type { BillingCycle, PlanTier } from "@/generated/prisma/enums";

export type Promo = { code: string; tier: PlanTier; percentOff: number; months: number };

export const PROMOS: Record<string, Promo> = {
  PRO50: { code: "PRO50", tier: "PRO", percentOff: 50, months: 3 },
  IA20: { code: "IA20", tier: "PRO_AI", percentOff: 20, months: 1 },
};

// Oferta da página de anúncios.
export const ADS_PROMO = PROMOS.PRO50;
// Cupom da landing page do Pro + IA.
export const PRO_AI_PROMO = PROMOS.IA20;

export const findPromo = (code: string | null | undefined): Promo | null =>
  (code && PROMOS[code.trim().toUpperCase()]) || null;

const round2 = (v: number) => Math.round(v * 100) / 100;
export const promoPrice = (promo: Promo, full = TIERS[promo.tier].priceBRL) => round2(full * (1 - promo.percentOff / 100));

// Oferta que ainda vale para o workspace (tem meses de desconto sobrando).
export function activePromo(ws: { promoCode: string | null; promoMonthsLeft: number }) {
  const promo = findPromo(ws.promoCode);
  return promo && ws.promoMonthsLeft > 0 ? { ...promo, monthsLeft: ws.promoMonthsLeft } : null;
}

// Oferta que vale para o plano escolhido no checkout (cartão e Pix usam a mesma regra).
export function promoFor(ws: { promoCode: string | null; promoMonthsLeft: number }, choice: { tier: PlanTier; cycle: BillingCycle }) {
  const promo = activePromo(ws);
  return promo && promo.tier === choice.tier && choice.cycle === "MONTHLY" ? promo : null;
}

// "no 1º mês" ou "nos 3 primeiros meses".
export const promoPeriod = (months: number) => (months === 1 ? "no 1º mês" : `nos ${months} primeiros meses`);

// "R$ 124,72 no 1º mês" ou "R$ 24,95/mês nos 3 primeiros meses".
export const promoPriceText = (promo: Promo, months = promo.months) =>
  `${formatBRL(promoPrice(promo))}${months === 1 ? "" : "/mês"} ${promoPeriod(months)}`;

// Liga a oferta ao workspace. Só para quem ainda não é cliente: nunca assinou no cartão, nunca
// pagou Pix. Se já havia outra oferta (ainda sem uso), vale a última. Devolve true se a oferta ficou valendo (agora ou antes).
export async function claimPromo(workspaceId: string, code: string) {
  const promo = findPromo(code);
  if (!promo) return false;
  const ws = await db.workspace.findUnique({
    where: { id: workspaceId },
    include: { subscription: { select: { id: true } }, pixPayments: { where: { status: "APPROVED" }, select: { id: true }, take: 1 } },
  });
  if (!ws) return false;
  if (ws.promoCode === promo.code) return ws.promoMonthsLeft > 0;
  if (ws.subscription || ws.pixPayments.length) return false;
  await db.workspace.update({ where: { id: workspaceId }, data: { promoCode: promo.code, promoMonthsLeft: promo.months } });
  return true;
}
