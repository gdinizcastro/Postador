// Cobrança com Mercado Pago: API mockada (nada sai para a internet). Precisa de PostgreSQL.
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { after, afterEach, test } from "node:test";
import { applyPreapproval, deferredStartDate, expireEndedSubscriptions, expireTrials, handleWebhook, planFor, refreshPendingSubscription, resyncSubscriptions, sendTrialReminders } from "@/lib/billing";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { verifyWebhookSignature, type Preapproval } from "@/lib/mercadopago";
import { cleanup, mockFetch, restoreFetch, seedWorkspace } from "./helpers";

const DAY = 86_400_000;
// Ids do Mercado Pago são únicos no banco: cada teste usa os seus (prefixo do workspace).
const pid = (workspaceId: string, name = "pre-1") => `${workspaceId}-${name}`;
const pre = (workspaceId: string, over: Partial<Preapproval> = {}): Preapproval => ({
  id: pid(workspaceId), status: "authorized", external_reference: workspaceId, init_point: "https://mp/checkout",
  next_payment_date: new Date(Date.now() + 30 * DAY).toISOString(), ...over,
});
const planOf = async (id: string) => (await db.workspace.findUniqueOrThrow({ where: { id } })).plan;

afterEach(restoreFetch);
after(async () => {
  await cleanup();
  await db.$disconnect();
});

test("deferredStartDate: só adia a 1ª cobrança para quem ainda é Pro", () => {
  const now = new Date("2026-12-17T12:00:00Z");
  const jan14 = new Date("2027-01-14T00:00:00Z");
  assert.equal(deferredStartDate("PRO", jan14, now), jan14);
  assert.equal(deferredStartDate("INACTIVE", jan14, now), undefined); // ex.: assinatura de teste cancelada à mão
  assert.equal(deferredStartDate("PRO", new Date("2026-12-01T00:00:00Z"), now), undefined);
  assert.equal(deferredStartDate("PRO", null, now), undefined);
  // Em teste grátis: a 1ª cobrança fica para o fim do teste.
  assert.equal(deferredStartDate("TRIAL", null, now, jan14), jan14);
  assert.equal(deferredStartDate("TRIAL", null, now, new Date("2026-12-01T00:00:00Z")), undefined);
});

test("planFor: autorizada é Pro; cancelada fica Pro só até o fim do período pago", () => {
  const now = new Date("2026-12-14T12:00:00Z");
  assert.equal(planFor("AUTHORIZED", null, now), "PRO");
  assert.equal(planFor("CANCELLED", new Date("2026-12-20T00:00:00Z"), now), "PRO");
  assert.equal(planFor("CANCELLED", new Date("2026-12-01T00:00:00Z"), now), "INACTIVE");
  assert.equal(planFor("PENDING", null, now), "INACTIVE");
  assert.equal(planFor("PAUSED", null, now), "INACTIVE");
  // Checkout abandonado durante o teste não tira o teste; depois do teste, fica sem plano.
  assert.equal(planFor("PENDING", null, now, new Date("2026-12-20T00:00:00Z")), "TRIAL");
  assert.equal(planFor("CANCELLED", null, now, new Date("2026-12-01T00:00:00Z")), "INACTIVE");
});

test("teste grátis: aviso 3 dias antes (uma vez só) e fim do teste deixa a conta sem plano", async () => {
  const now = new Date();
  const soon = await seedWorkspace({ plan: "TRIAL", trialEndsAt: new Date(now.getTime() + 2 * DAY) });
  const far = await seedWorkspace({ plan: "TRIAL", trialEndsAt: new Date(now.getTime() + 10 * DAY) });
  const ended = await seedWorkspace({ plan: "TRIAL", trialEndsAt: new Date(now.getTime() - DAY) });

  assert.ok((await sendTrialReminders(now)) >= 1);
  const ws = async (id: string) => db.workspace.findUniqueOrThrow({ where: { id } });
  assert.ok((await ws(soon.workspace.id)).trialReminderSentAt);
  assert.equal((await ws(far.workspace.id)).trialReminderSentAt, null);
  await sendTrialReminders(now);
  assert.equal((await ws(soon.workspace.id)).trialReminderSentAt?.getTime(), now.getTime(), "não reenvia");

  assert.ok((await expireTrials(now)) >= 1);
  assert.equal(await planOf(ended.workspace.id), "INACTIVE");
  assert.equal(await planOf(soon.workspace.id), "TRIAL");
  assert.equal(await planOf(far.workspace.id), "TRIAL");
});

test("assinou durante o teste e cancelou antes de pagar: volta ao teste, depois fica sem plano", async () => {
  const trialEndsAt = new Date(Date.now() + 5 * DAY);
  const { workspace } = await seedWorkspace({ plan: "TRIAL", trialEndsAt });
  await db.subscription.create({ data: { workspaceId: workspace.id, externalId: pid(workspace.id), status: "PENDING" } });
  // Autorizada com a 1ª cobrança no fim do teste: já é Pro.
  assert.equal(await applyPreapproval(pre(workspace.id, { next_payment_date: trialEndsAt.toISOString() })), "PRO");
  // Cancelou: continua Pro até a data da 1ª cobrança (fim do teste) e depois fica sem plano.
  assert.equal(await applyPreapproval(pre(workspace.id, { status: "cancelled" })), "PRO");
  assert.ok((await expireEndedSubscriptions(new Date(Date.now() + 6 * DAY))) >= 1);
  assert.equal(await planOf(workspace.id), "INACTIVE");
});

test("pagamento aprovado libera o Pro; cancelar mantém até o fim do período e depois fica sem plano", async () => {
  const { workspace } = await seedWorkspace({ plan: "INACTIVE" });
  await db.subscription.create({ data: { workspaceId: workspace.id, externalId: pid(workspace.id), status: "PENDING" } });

  assert.equal(await applyPreapproval(pre(workspace.id)), "PRO");
  const paid = await db.subscription.findUniqueOrThrow({ where: { workspaceId: workspace.id } });
  assert.equal(paid.status, "AUTHORIZED");
  assert.ok(paid.currentPeriodEnd);

  // Depois de cancelada, a "próxima cobrança" que o Mercado Pago mostra não muda o período pago.
  const later = new Date(Date.now() + 90 * DAY).toISOString();
  assert.equal(await applyPreapproval(pre(workspace.id, { status: "cancelled", next_payment_date: later })), "PRO");
  const cancelled = await db.subscription.findUniqueOrThrow({ where: { workspaceId: workspace.id } });
  assert.equal(cancelled.status, "CANCELLED");
  assert.equal(cancelled.currentPeriodEnd?.getTime(), paid.currentPeriodEnd.getTime());

  assert.equal(await expireEndedSubscriptions(new Date(Date.now() + 10 * DAY)), 0);
  assert.equal(await planOf(workspace.id), "PRO");
  assert.ok((await expireEndedSubscriptions(new Date(Date.now() + 31 * DAY))) >= 1);
  assert.equal(await planOf(workspace.id), "INACTIVE");
});

test("cancelar uma assinatura que nunca foi paga não dá Pro", async () => {
  const { workspace } = await seedWorkspace({ plan: "INACTIVE" });
  await db.subscription.create({ data: { workspaceId: workspace.id, externalId: pid(workspace.id), status: "PENDING" } });
  assert.equal(await applyPreapproval(pre(workspace.id, { status: "cancelled" })), "INACTIVE");
});

test("aviso de um checkout antigo e abandonado é ignorado", async () => {
  const { workspace } = await seedWorkspace({ plan: "INACTIVE" });
  await db.subscription.create({ data: { workspaceId: workspace.id, externalId: pid(workspace.id, "pre-novo"), status: "PENDING" } });
  assert.equal(await applyPreapproval(pre(workspace.id, { id: pid(workspace.id, "pre-velho"), status: "cancelled" })), null);
  const sub = await db.subscription.findUniqueOrThrow({ where: { workspaceId: workspace.id } });
  assert.equal(sub.externalId, pid(workspace.id, "pre-novo"));
});

test("webhook busca o estado real na API (assinatura e cobrança mensal)", async () => {
  const { workspace } = await seedWorkspace({ plan: "INACTIVE" });
  await db.subscription.create({ data: { workspaceId: workspace.id, externalId: pid(workspace.id), status: "PENDING" } });
  const calls = mockFetch([
    [/\/authorized_payments\/777$/, () => ({ id: 777, preapproval_id: pid(workspace.id), status: "processed" })],
    [/\/preapproval\/[^/]+-pre-1$/, () => pre(workspace.id)],
  ]);
  assert.equal(await handleWebhook("subscription_authorized_payment", "777"), "PRO");
  assert.deepEqual(calls.map((c) => c.url.replace(/^https:\/\/api\.mercadopago\.com/, "")), ["/authorized_payments/777", `/preapproval/${pid(workspace.id)}`]);
  assert.equal(await handleWebhook("payment", "1"), null);
});

test("assinatura do webhook (x-signature)", () => {
  const secret = "segredo-teste";
  const old = env.MERCADOPAGO_WEBHOOK_SECRET;
  env.MERCADOPAGO_WEBHOOK_SECRET = secret;
  try {
    const ts = "1700000000";
    const v1 = crypto.createHmac("sha256", secret).update(`id:abc123;request-id:req-1;ts:${ts};`).digest("hex");
    assert.equal(verifyWebhookSignature(`ts=${ts},v1=${v1}`, "req-1", "ABC123"), true);
    assert.equal(verifyWebhookSignature(`ts=${ts},v1=${v1}`, "req-2", "abc123"), false);
    assert.equal(verifyWebhookSignature(null, "req-1", "abc123"), false);
  } finally {
    env.MERCADOPAGO_WEBHOOK_SECRET = old;
  }
});

test("ao abrir a tela Plano, um checkout pendente é conferido na API (webhook atrasado)", async () => {
  const { workspace } = await seedWorkspace({ plan: "INACTIVE" });
  await db.subscription.create({ data: { workspaceId: workspace.id, externalId: pid(workspace.id), status: "PENDING" } });
  mockFetch([[/\/preapproval\/[^/]+-pre-1$/, () => pre(workspace.id)]]);
  assert.equal(await refreshPendingSubscription(workspace.id), "PRO");
  assert.equal(await planOf(workspace.id), "PRO");
  assert.equal(await refreshPendingSubscription(workspace.id), null); // já autorizada: nada a fazer
});

test("conferência de hora em hora pega cancelamento feito pelo lado do Mercado Pago", async () => {
  const { workspace } = await seedWorkspace({ plan: "PRO" });
  const paidUntil = new Date(Date.now() + 5 * DAY);
  await db.subscription.create({ data: { workspaceId: workspace.id, externalId: pid(workspace.id), status: "AUTHORIZED", currentPeriodEnd: paidUntil } });
  mockFetch([[/\/preapproval\/[^/]+$/, (url) => url.endsWith(pid(workspace.id)) ? pre(workspace.id, { status: "cancelled" }) : new Response("{}", { status: 404 })]]);
  await resyncSubscriptions();
  const sub = await db.subscription.findUniqueOrThrow({ where: { workspaceId: workspace.id } });
  assert.equal(sub.status, "CANCELLED");
  assert.equal(await planOf(workspace.id), "PRO"); // ainda dentro do período pago
});
