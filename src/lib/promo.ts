// Ofertas com desconto no Pro (ex.: página de anúncios do Google Ads em /oferta).
// A pessoa chega pela página, cria a conta (teste grátis normal de 14 dias) e a oferta fica
// guardada no workspace. Ao assinar, os primeiros meses saem com desconto:
// - cartão: a assinatura do Mercado Pago é criada com o valor com desconto e, depois das
//   cobranças da oferta, o valor volta ao preço cheio (applyPreapproval / worker);
// - Pix: cada mês pago com Pix gasta 1 mês da oferta.
import { db } from "./db";
import { TIERS } from "./plans";

export type Promo = { code: string; percentOff: number; months: number };

export const PROMOS: Record<string, Promo> = {
  PRO50: { code: "PRO50", percentOff: 50, months: 3 },
};

// Oferta da página de anúncios.
export const ADS_PROMO = PROMOS.PRO50;

export const findPromo = (code: string | null | undefined): Promo | null =>
  (code && PROMOS[code.trim().toUpperCase()]) || null;

const round2 = (v: number) => Math.round(v * 100) / 100;
export const promoPrice = (promo: Promo, full = TIERS.PRO.priceBRL) => round2(full * (1 - promo.percentOff / 100));

// Oferta que ainda vale para o workspace (tem meses de desconto sobrando).
export function activePromo(ws: { promoCode: string | null; promoMonthsLeft: number }) {
  const promo = findPromo(ws.promoCode);
  return promo && ws.promoMonthsLeft > 0 ? { ...promo, monthsLeft: ws.promoMonthsLeft } : null;
}

// Liga a oferta ao workspace. Só para quem ainda não é cliente: nunca assinou no cartão, nunca
// pagou Pix e não tem outra oferta. Devolve true se a oferta ficou valendo (agora ou antes).
export async function claimPromo(workspaceId: string, code: string) {
  const promo = findPromo(code);
  if (!promo) return false;
  const ws = await db.workspace.findUnique({
    where: { id: workspaceId },
    include: { subscription: { select: { id: true } }, pixPayments: { where: { status: "APPROVED" }, select: { id: true }, take: 1 } },
  });
  if (!ws) return false;
  if (ws.promoCode) return ws.promoCode === promo.code && ws.promoMonthsLeft > 0;
  if (ws.subscription || ws.pixPayments.length) return false;
  await db.workspace.update({ where: { id: workspaceId }, data: { promoCode: promo.code, promoMonthsLeft: promo.months } });
  return true;
}
