// Pix (pagamento avulso de 1 mês): API do Mercado Pago mockada. Precisa de PostgreSQL.
import assert from "node:assert/strict";
import { after, afterEach, test } from "node:test";
import { applyPreapproval, BillingError, expireEndedSubscriptions, subscribeWithCard } from "@/lib/billing";
import { db } from "@/lib/db";
import { mpDate, type MpPayment, type Preapproval } from "@/lib/mercadopago";
import { applyPixPayment, createPixCharge, expirePixPeriods, refreshPixPayment, sendPixReminders } from "@/lib/pix";
import { PLANS } from "@/lib/plans";
import { cleanup, mockFetch, restoreFetch, seedWorkspace } from "./helpers";

const DAY = 86_400_000;
const ws = (id: string) => db.workspace.findUniqueOrThrow({ where: { id } });
const payment = (id: string, pixId: string, status: MpPayment["status"] = "approved"): MpPayment =>
  ({ id, status, external_reference: `pix:${pixId}` });
let seq = 0;
const mpId = () => `${Date.now()}${++seq}`;

// Mercado Pago falso: cria a cobrança com QR Code e devolve o estado pedido na consulta.
function mockPix(state: { status: MpPayment["status"] } = { status: "pending" }) {
  const bodies: Record<string, unknown>[] = [];
  const headers: Record<string, string>[] = [];
  let created: MpPayment | null = null;
  const calls = mockFetch([
    [/\/v1\/payments$/, (_u, init) => {
      const body = JSON.parse(String(init?.body));
      bodies.push(body);
      headers.push(init?.headers as Record<string, string>);
      created = { id: mpId(), status: "pending", external_reference: body.external_reference,
        point_of_interaction: { transaction_data: { qr_code: "000201PIXCOPIAECOLA", qr_code_base64: "iVBORw0KGgo=", ticket_url: "https://mp/ticket" } } };
      return created;
    }],
    [/\/v1\/payments\/\d+$/, () => ({ ...created!, status: state.status })],
  ]);
  return { bodies, headers, calls, state };
}

afterEach(restoreFetch);
after(async () => {
  await cleanup();
  await db.$disconnect();
});

test("mpDate usa o fuso de Brasília", () => {
  assert.equal(mpDate(new Date("2026-12-18T15:30:00.000Z")), "2026-12-18T12:30:00.000-03:00");
});

test("gerar Pix: cria a cobrança no Mercado Pago com QR Code e reaproveita enquanto vale", async () => {
  const { workspace, user } = await seedWorkspace({ plan: "TRIAL" });
  const mp = mockPix();
  const pix = await createPixCharge(workspace.id, { email: user.email, name: "Maria Silva" });
  assert.equal(mp.bodies[0].payment_method_id, "pix");
  assert.equal(mp.bodies[0].transaction_amount, PLANS.PRO.priceBRL);
  assert.equal(mp.bodies[0].external_reference, `pix:${pix.id}`);
  assert.deepEqual(mp.bodies[0].payer, { email: user.email, first_name: "Maria" });
  assert.equal(mp.headers[0]["X-Idempotency-Key"], pix.id);
  assert.equal(pix.qrCode, "000201PIXCOPIAECOLA");
  assert.equal(pix.status, "PENDING");

  const again = await createPixCharge(workspace.id, { email: user.email });
  assert.equal(again.id, pix.id);
  assert.equal(mp.bodies.length, 1, "não gera outra cobrança à toa");
});

test("Pix não é oferecido para quem já paga no cartão", async () => {
  const { workspace, user } = await seedWorkspace({ plan: "PRO" });
  await db.subscription.create({ data: { workspaceId: workspace.id, externalId: `${workspace.id}-c`, status: "AUTHORIZED" } });
  await assert.rejects(createPixCharge(workspace.id, { email: user.email }), BillingError);
});

test("Pix aprovado: libera o Pro por 1 mês; durante o teste, o mês começa no fim do teste", async () => {
  const trialEndsAt = new Date(Date.now() + 5 * DAY);
  const { workspace, user } = await seedWorkspace({ plan: "TRIAL", trialEndsAt });
  const mp = mockPix({ status: "approved" });
  const pix = await createPixCharge(workspace.id, { email: user.email });

  const done = await refreshPixPayment(pix.id);
  assert.equal(done?.status, "APPROVED");
  const w = await ws(workspace.id);
  assert.equal(w.plan, "PRO");
  const expected = new Date(trialEndsAt);
  expected.setMonth(expected.getMonth() + 1);
  assert.equal(w.pixPaidUntil?.getTime(), expected.getTime());

  // Aviso repetido não soma outro mês.
  await applyPixPayment(payment(pix.externalId, pix.id));
  assert.equal((await ws(workspace.id)).pixPaidUntil?.getTime(), expected.getTime());
  assert.equal(mp.calls.filter((c) => c.method === "GET").length, 1);
});

test("renovar antes de vencer: o novo mês começa no vencimento (não perde dias)", async () => {
  const paidUntil = new Date(Date.now() + 2 * DAY);
  const { workspace, user } = await seedWorkspace({ plan: "PRO" });
  await db.workspace.update({ where: { id: workspace.id }, data: { pixPaidUntil: paidUntil } });
  mockPix({ status: "approved" });
  const pix = await createPixCharge(workspace.id, { email: user.email });
  await refreshPixPayment(pix.id);
  const expected = new Date(paidUntil);
  expected.setMonth(expected.getMonth() + 1);
  assert.equal((await ws(workspace.id)).pixPaidUntil?.getTime(), expected.getTime());
});

test("Pix recusado ou que passou da validade não libera nada", async () => {
  const { workspace, user } = await seedWorkspace({ plan: "INACTIVE" });
  mockPix({ status: "cancelled" });
  const pix = await createPixCharge(workspace.id, { email: user.email });
  assert.equal((await refreshPixPayment(pix.id))?.status, "EXPIRED");
  assert.equal((await ws(workspace.id)).plan, "INACTIVE");

  mockPix({ status: "pending" });
  const old = await createPixCharge(workspace.id, { email: user.email });
  const late = new Date(old.expiresAt.getTime() + 20 * 60_000);
  assert.equal((await refreshPixPayment(old.id, late))?.status, "EXPIRED");
});

test("aviso de renovação 3 dias antes (uma vez por período) e fim do Pix deixa sem plano", async () => {
  const now = new Date();
  const { workspace } = await seedWorkspace({ plan: "PRO" });
  await db.workspace.update({ where: { id: workspace.id }, data: { pixPaidUntil: new Date(now.getTime() + 2 * DAY) } });
  assert.ok((await sendPixReminders(now)) >= 1);
  const first = (await ws(workspace.id)).pixReminderSentFor;
  assert.ok(first);
  await sendPixReminders(now);
  assert.equal((await ws(workspace.id)).pixReminderSentFor?.getTime(), first.getTime());

  assert.ok((await expirePixPeriods(new Date(now.getTime() + 3 * DAY))) >= 1);
  assert.equal((await ws(workspace.id)).plan, "INACTIVE");
});

test("cartão e Pix juntos: cartão cancelado não derruba o Pro pago no Pix; cartão novo começa a cobrar depois do Pix", async () => {
  const pixUntil = new Date(Date.now() + 20 * DAY);
  const { workspace } = await seedWorkspace({ plan: "PRO" });
  await db.workspace.update({ where: { id: workspace.id }, data: { pixPaidUntil: pixUntil } });
  await db.subscription.create({ data: { workspaceId: workspace.id, externalId: `${workspace.id}-old`, status: "CANCELLED", currentPeriodEnd: new Date(Date.now() - DAY) } });
  assert.equal(await expireEndedSubscriptions(), 0);
  assert.equal((await ws(workspace.id)).plan, "PRO");
  assert.equal(await applyPreapproval({ id: `${workspace.id}-old`, status: "cancelled", external_reference: workspace.id } as Preapproval), "PRO");

  let body: Record<string, unknown> = {};
  mockFetch([[/\/preapproval$/, (_u, init) => { body = JSON.parse(String(init?.body)); return { id: `${workspace.id}-new`, status: "authorized", external_reference: workspace.id }; }]]);
  await subscribeWithCard(workspace.id, "c@gmail.com", "tok");
  assert.equal((body.auto_recurring as Record<string, unknown>).start_date, pixUntil.toISOString());
});
