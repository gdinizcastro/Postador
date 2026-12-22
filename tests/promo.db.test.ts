// Oferta da página de anúncios (50% off nos 3 primeiros meses): API do Mercado Pago mockada. Precisa de PostgreSQL.
import assert from "node:assert/strict";
import { after, afterEach, test } from "node:test";
import { applyPreapproval, subscribeWithCard } from "@/lib/billing";
import { db } from "@/lib/db";
import type { MpPayment, Preapproval } from "@/lib/mercadopago";
import { applyPixPayment, createPixCharge } from "@/lib/pix";
import { TIERS } from "@/lib/plans";
import { ADS_PROMO, PRO_AI_PROMO, activePromo, claimPromo, findPromo, promoFor, promoPrice } from "@/lib/promo";
import { cleanup, mockFetch, restoreFetch, seedWorkspace } from "./helpers";

const DAY = 86_400_000;
const ws = (id: string) => db.workspace.findUniqueOrThrow({ where: { id } });
const sub = (workspaceId: string) => db.subscription.findUniqueOrThrow({ where: { workspaceId } });
const pre = (workspaceId: string, over: Partial<Preapproval> = {}): Preapproval => ({
  id: `${workspaceId}-promo`, status: "authorized", external_reference: workspaceId,
  next_payment_date: new Date(Date.now() + 30 * DAY).toISOString(), ...over,
});

afterEach(restoreFetch);
after(async () => {
  await cleanup();
  await db.$disconnect();
});

test("oferta: código e preço com desconto", () => {
  assert.equal(findPromo("pro50"), ADS_PROMO);
  assert.equal(findPromo("nada"), null);
  assert.equal(promoPrice(ADS_PROMO, 39.9), 19.95);
  assert.equal(activePromo({ promoCode: "PRO50", promoMonthsLeft: 0 }), null);
  assert.equal(activePromo({ promoCode: "PRO50", promoMonthsLeft: 2 })?.monthsLeft, 2);
});

test("oferta: só vale para quem ainda não é cliente", async () => {
  const { workspace: novo } = await seedWorkspace({ plan: "TRIAL" });
  assert.equal(await claimPromo(novo.id, "pro50"), true);
  assert.equal(await claimPromo(novo.id, "PRO50"), true); // repetir não muda nada
  const w = await ws(novo.id);
  assert.equal(w.promoCode, "PRO50");
  assert.equal(w.promoMonthsLeft, 3);

  const { workspace: cliente } = await seedWorkspace({ plan: "PRO" });
  await db.subscription.create({ data: { workspaceId: cliente.id, externalId: `${cliente.id}-x`, status: "CANCELLED" } });
  assert.equal(await claimPromo(cliente.id, "pro50"), false);
  assert.equal((await ws(cliente.id)).promoMonthsLeft, 0);
  assert.equal(await claimPromo(novo.id, "inventado"), false);
});

test("oferta no cartão: assinatura sai com 50% e volta ao preço cheio depois de 3 cobranças", async () => {
  const trialEndsAt = new Date(Date.now() + 10 * DAY);
  const { workspace } = await seedWorkspace({ plan: "TRIAL", trialEndsAt });
  await claimPromo(workspace.id, "pro50");

  let body: Record<string, unknown> = {};
  mockFetch([[/\/preapproval$/, (_u, init) => { body = JSON.parse(String(init?.body)); return pre(workspace.id, { summarized: { charged_quantity: 0 } }); }]]);
  await subscribeWithCard(workspace.id, "c@gmail.com", "tok");
  const auto = body.auto_recurring as Record<string, unknown>;
  assert.equal(auto.transaction_amount, promoPrice(ADS_PROMO));
  assert.equal(auto.start_date, trialEndsAt.toISOString()); // teste grátis continua grátis
  assert.match(String(body.reason), /50% off/);
  let s = await sub(workspace.id);
  assert.equal(s.promoMonths, 3);
  assert.ok(s.promoFullPriceAt && s.promoFullPriceAt > new Date(trialEndsAt.getTime() + 55 * DAY));
  assert.equal((await ws(workspace.id)).promoMonthsLeft, 0); // a oferta passou para a assinatura

  // 2 cobranças pagas: continua com desconto (nenhuma chamada para mudar o valor).
  let calls = mockFetch([]);
  await applyPreapproval(pre(workspace.id, { summarized: { charged_quantity: 2 } }));
  assert.equal(calls.length, 0);

  // 3ª cobrança paga: as próximas voltam ao preço cheio.
  let put: Record<string, unknown> = {};
  calls = mockFetch([[/\/preapproval\/[^/]+-promo$/, (_u, init) => { put = JSON.parse(String(init?.body)); return pre(workspace.id); }]]);
  await applyPreapproval(pre(workspace.id, { summarized: { charged_quantity: 3 } }));
  assert.equal(calls[0].method, "PUT");
  assert.deepEqual(put, { auto_recurring: { transaction_amount: TIERS.PRO.priceBRL, currency_id: "BRL" } });
  s = await sub(workspace.id);
  assert.equal(s.promoMonths, 0);
  assert.equal(s.promoFullPriceAt, null);
});

test("oferta no cartão: sem o resumo do Mercado Pago, volta ao preço cheio pela data de reserva", async () => {
  const { workspace } = await seedWorkspace({ plan: "PRO" });
  await db.subscription.create({ data: { workspaceId: workspace.id, externalId: `${workspace.id}-promo`, status: "AUTHORIZED",
    promoMonths: 3, promoFullPriceAt: new Date(Date.now() - DAY) } });
  const calls = mockFetch([[/\/preapproval\/[^/]+-promo$/, () => pre(workspace.id)]]);
  await applyPreapproval(pre(workspace.id));
  assert.equal(calls.length, 1);
  assert.equal((await sub(workspace.id)).promoMonths, 0);
});

test("oferta no cartão: falha ao mudar o valor não derruba o aviso e tenta de novo depois", async () => {
  const { workspace } = await seedWorkspace({ plan: "PRO" });
  await db.subscription.create({ data: { workspaceId: workspace.id, externalId: `${workspace.id}-promo`, status: "AUTHORIZED", promoMonths: 3 } });
  mockFetch([[/\/preapproval\/[^/]+-promo$/, () => new Response("{}", { status: 500 })]]);
  assert.equal(await applyPreapproval(pre(workspace.id, { summarized: { charged_quantity: 3 } })), "PRO");
  assert.equal((await sub(workspace.id)).promoMonths, 3);
});

test("oferta no Pix: cada mês pago gasta 1 mês da oferta; depois volta ao preço cheio", async () => {
  const { workspace, user } = await seedWorkspace({ plan: "TRIAL" });
  await db.workspace.update({ where: { id: workspace.id }, data: { promoCode: "PRO50", promoMonthsLeft: 1 } });
  const amounts: number[] = [];
  let created: MpPayment | null = null;
  mockFetch([[/\/v1\/payments$/, (_u, init) => {
    const b = JSON.parse(String(init?.body));
    amounts.push(b.transaction_amount);
    created = { id: `${Date.now()}${amounts.length}`, status: "pending", external_reference: b.external_reference,
      point_of_interaction: { transaction_data: { qr_code: "000201", qr_code_base64: "iVBO" } } };
    return created;
  }]]);

  const pix = await createPixCharge(workspace.id, { email: user.email });
  assert.equal(amounts[0], promoPrice(ADS_PROMO));
  assert.equal(pix.promo, true);
  await applyPixPayment({ id: pix.externalId, status: "approved", external_reference: `pix:${pix.id}` });
  assert.equal((await ws(workspace.id)).promoMonthsLeft, 0);

  const next = await createPixCharge(workspace.id, { email: user.email });
  assert.equal(amounts[1], TIERS.PRO.priceBRL);
  assert.equal(next.promo, false);
});

test("cupom IA20: só vale no Pro + IA mensal, e a última oferta sem uso substitui a anterior", async () => {
  const { workspace } = await seedWorkspace({ plan: "TRIAL" });
  await claimPromo(workspace.id, "pro50");
  assert.equal(await claimPromo(workspace.id, "ia20"), true);
  const w = await ws(workspace.id);
  assert.equal(w.promoCode, "IA20");
  assert.equal(w.promoMonthsLeft, PRO_AI_PROMO.months);
  assert.equal(promoFor(w, { tier: "PRO_AI", cycle: "MONTHLY" })?.code, "IA20");
  assert.equal(promoFor(w, { tier: "PRO_AI", cycle: "YEARLY" }), null);
  assert.equal(promoFor(w, { tier: "PRO", cycle: "MONTHLY" }), null);
  assert.equal(promoFor(w, { tier: "AGENCY", cycle: "MONTHLY" }), null);
  assert.equal(promoFor({ promoCode: "PRO50", promoMonthsLeft: 3 }, { tier: "PRO_AI", cycle: "MONTHLY" }), null);
});

test("cupom IA20 no cartão: 1ª cobrança com 20% e depois o preço cheio do Pro + IA", async () => {
  const { workspace } = await seedWorkspace({ plan: "TRIAL", trialEndsAt: new Date(Date.now() + 10 * DAY) });
  await claimPromo(workspace.id, "ia20");
  let body: Record<string, unknown> = {};
  let put: Record<string, unknown> = {};
  mockFetch([
    [/\/preapproval$/, (_u, init) => { body = JSON.parse(String(init?.body)); return pre(workspace.id, { summarized: { charged_quantity: 0 } }); }],
    [/\/preapproval\/[^/]+-promo$/, (_u, init) => { put = JSON.parse(String(init?.body)); return pre(workspace.id); }],
  ]);
  await subscribeWithCard(workspace.id, "c@gmail.com", "tok", undefined, { tier: "PRO_AI", cycle: "MONTHLY" });
  assert.equal((body.auto_recurring as Record<string, unknown>).transaction_amount, Math.round(TIERS.PRO_AI.priceBRL * 80) / 100);
  assert.match(String(body.reason), /Pro \+ IA \(20% off no 1º mês\)/);
  assert.equal((await sub(workspace.id)).promoMonths, 1);
  assert.deepEqual(put, {});

  await applyPreapproval(pre(workspace.id, { summarized: { charged_quantity: 1 } }));
  assert.deepEqual(put, { auto_recurring: { transaction_amount: TIERS.PRO_AI.priceBRL, currency_id: "BRL" } });
  assert.equal((await sub(workspace.id)).promoMonths, 0);
  assert.equal((await ws(workspace.id)).promoMonthsLeft, 0);
});

test("cupom IA20 no Pix: 1º mês do Pro + IA com 20%, o seguinte no preço cheio", async () => {
  const { workspace, user } = await seedWorkspace({ plan: "TRIAL" });
  await claimPromo(workspace.id, "ia20");
  const amounts: number[] = [];
  mockFetch([[/\/v1\/payments$/, (_u, init) => {
    const b = JSON.parse(String(init?.body));
    amounts.push(b.transaction_amount);
    return { id: `${Date.now()}${amounts.length}`, status: "pending", external_reference: b.external_reference,
      point_of_interaction: { transaction_data: { qr_code: "000201", qr_code_base64: "iVBO" } } };
  }]]);
  const choice = { tier: "PRO_AI", cycle: "MONTHLY" } as const;
  const pix = await createPixCharge(workspace.id, { email: user.email }, new Date(), choice);
  assert.equal(pix.promo, true);
  await applyPixPayment({ id: pix.externalId, status: "approved", external_reference: `pix:${pix.id}` });
  await createPixCharge(workspace.id, { email: user.email }, new Date(), choice);
  assert.deepEqual(amounts, [promoPrice(PRO_AI_PROMO), TIERS.PRO_AI.priceBRL]);
});
