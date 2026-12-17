// Checkout transparente (cartão digitado no site): API do Mercado Pago mockada. Precisa de PostgreSQL.
import assert from "node:assert/strict";
import { after, afterEach, test } from "node:test";
import { BillingError, changeCard, daysLeft, subscribeWithCard, subscribeWithMpAccount } from "@/lib/billing";
import { db } from "@/lib/db";
import { cardErrorMessage, MercadoPagoError, type Preapproval } from "@/lib/mercadopago";
import { cleanup, mockFetch, restoreFetch, seedWorkspace } from "./helpers";

const DAY = 86_400_000;
const pre = (workspaceId: string, over: Partial<Preapproval> = {}): Preapproval => ({
  id: `${workspaceId}-card`, status: "authorized", external_reference: workspaceId,
  next_payment_date: new Date(Date.now() + 30 * DAY).toISOString(), ...over,
});
const planOf = async (id: string) => (await db.workspace.findUniqueOrThrow({ where: { id } })).plan;

afterEach(restoreFetch);
after(async () => {
  await cleanup();
  await db.$disconnect();
});

test("daysLeft: arredonda para cima e nunca fica negativo", () => {
  const now = new Date("2026-12-17T12:00:00Z");
  assert.equal(daysLeft(new Date("2026-12-27T12:00:00Z"), now), 10);
  assert.equal(daysLeft(new Date("2026-12-17T13:00:00Z"), now), 1);
  assert.equal(daysLeft(new Date("2026-12-01T00:00:00Z"), now), 0);
  assert.equal(daysLeft(null, now), 0);
});

test("assinar com cartão: cria a assinatura já autorizada com o token e libera o Pro", async () => {
  const { workspace } = await seedWorkspace({ plan: "INACTIVE" });
  let body: Record<string, unknown> = {};
  mockFetch([[/\/preapproval$/, (_u, init) => { body = JSON.parse(String(init?.body)); return pre(workspace.id); }]]);
  assert.equal(await subscribeWithCard(workspace.id, "cliente@gmail.com", "tok-123", { brand: "visa", lastFour: "4242" }), "PRO");
  assert.equal(body.card_token_id, "tok-123");
  assert.equal(body.status, "authorized");
  assert.equal(body.payer_email, "cliente@gmail.com");
  assert.equal((body.auto_recurring as Record<string, unknown>).start_date, undefined); // cobra na hora
  const sub = await db.subscription.findUniqueOrThrow({ where: { workspaceId: workspace.id } });
  assert.equal(sub.status, "AUTHORIZED");
  assert.equal(sub.cardBrand, "visa");
  assert.equal(sub.cardLastFour, "4242");
  assert.equal(await planOf(workspace.id), "PRO");
});

test("assinar com cartão: cartão recusado não muda nada e não pode assinar duas vezes", async () => {
  const { workspace } = await seedWorkspace({ plan: "INACTIVE" });
  mockFetch([[/\/preapproval$/, () => new Response(JSON.stringify({ message: "CC_VAL_433 Credit card validation has failed" }), { status: 400 })]]);
  await assert.rejects(subscribeWithCard(workspace.id, "c@gmail.com", "tok"), (e) => {
    assert.match(cardErrorMessage(e), /recusado/);
    return e instanceof MercadoPagoError;
  });
  assert.equal(await db.subscription.findUnique({ where: { workspaceId: workspace.id } }), null);
  assert.equal(await planOf(workspace.id), "INACTIVE");

  await db.subscription.create({ data: { workspaceId: workspace.id, externalId: `${workspace.id}-x`, status: "AUTHORIZED" } });
  await assert.rejects(subscribeWithCard(workspace.id, "c@gmail.com", "tok"), BillingError);
});

test("assinar de novo com dias pagos restantes: 1ª cobrança só no fim do período", async () => {
  const { workspace } = await seedWorkspace({ plan: "PRO" });
  const paidUntil = new Date(Date.now() + 10 * DAY);
  await db.subscription.create({ data: { workspaceId: workspace.id, externalId: `${workspace.id}-old`, status: "CANCELLED", currentPeriodEnd: paidUntil } });
  let body: Record<string, unknown> = {};
  mockFetch([[/\/preapproval$/, (_u, init) => { body = JSON.parse(String(init?.body)); return pre(workspace.id, { next_payment_date: paidUntil.toISOString() }); }]]);
  await subscribeWithCard(workspace.id, "c@gmail.com", "tok");
  assert.equal((body.auto_recurring as Record<string, unknown>).start_date, paidUntil.toISOString());
});

test("trocar cartão: atualiza o token no Mercado Pago e reativa assinatura pausada", async () => {
  const { workspace } = await seedWorkspace({ plan: "PRO" });
  await db.subscription.create({ data: { workspaceId: workspace.id, externalId: `${workspace.id}-card`, status: "PAUSED",
    currentPeriodEnd: new Date(Date.now() + 2 * DAY), cardBrand: "visa", cardLastFour: "1111" } });
  let body: Record<string, unknown> = {};
  const calls = mockFetch([[/\/preapproval\/[^/]+-card$/, (_u, init) => { body = JSON.parse(String(init?.body)); return pre(workspace.id); }]]);
  await changeCard(workspace.id, "tok-novo", { brand: "master", lastFour: "5555" });
  assert.equal(calls[0].method, "PUT");
  assert.deepEqual(body, { card_token_id: "tok-novo", status: "authorized" });
  const sub = await db.subscription.findUniqueOrThrow({ where: { workspaceId: workspace.id } });
  assert.equal(sub.status, "AUTHORIZED");
  assert.equal(sub.cardLastFour, "5555");
});

test("trocar cartão sem assinatura ativa é recusado", async () => {
  const { workspace } = await seedWorkspace({ plan: "INACTIVE" });
  await assert.rejects(changeCard(workspace.id, "tok"), BillingError);
});

test("pagar com a conta Mercado Pago: cria assinatura pendente e devolve o link do Mercado Pago", async () => {
  const { workspace } = await seedWorkspace({ plan: "INACTIVE" });
  let body: Record<string, unknown> = {};
  mockFetch([[/\/preapproval$/, (_u, init) => { body = JSON.parse(String(init?.body)); return pre(workspace.id, { status: "pending", init_point: "https://mp/checkout" }); }]]);
  assert.equal(await subscribeWithMpAccount(workspace.id, "conta@mp.com"), "https://mp/checkout");
  assert.equal(body.status, "pending");
  assert.equal(body.card_token_id, undefined);
  const sub = await db.subscription.findUniqueOrThrow({ where: { workspaceId: workspace.id } });
  assert.equal(sub.status, "PENDING");
  assert.equal(await planOf(workspace.id), "INACTIVE");
});
