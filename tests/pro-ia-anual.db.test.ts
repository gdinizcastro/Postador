// Pro + IA e plano anual: limites, teste de 7 dias, cartão (troca de plano) e Pix anual. Precisa de PostgreSQL.
import assert from "node:assert/strict";
import { after, afterEach, test } from "node:test";
import { BillingError, carryOver, deferredStartDate, startAiTrial, subscribeWithCard } from "@/lib/billing";
import { db } from "@/lib/db";
import type { MpPayment, Preapproval } from "@/lib/mercadopago";
import { applyPixPayment, createPixCharge } from "@/lib/pix";
import { limitsOf, priceOf, TIERS, TRIALS, yearlyMonthlyEquivalent } from "@/lib/plans";
import { cleanup, mockFetch, restoreFetch, seedWorkspace } from "./helpers";

const DAY = 86_400_000;
const ws = (id: string) => db.workspace.findUniqueOrThrow({ where: { id } });

afterEach(restoreFetch);
after(async () => {
  await cleanup();
  await db.$disconnect();
});

test("preços: anual = 10 mensalidades", () => {
  assert.equal(priceOf("PRO", "MONTHLY"), 49.9);
  assert.equal(priceOf("PRO", "YEARLY"), 499);
  assert.equal(priceOf("PRO_AI", "YEARLY"), 1559);
  assert.equal(yearlyMonthlyEquivalent("PRO"), 41.58);
});

test("limitsOf: estado + plano pago + teste do Pro + IA", () => {
  const now = new Date();
  assert.equal(limitsOf({ plan: "PRO", tier: "PRO_AI" }).aiVideosPerMonth, TIERS.PRO_AI.aiVideosPerMonth);
  assert.equal(limitsOf({ plan: "PRO", tier: "PRO" }).aiVideosPerMonth, 0);
  assert.equal(limitsOf({ plan: "TRIAL", tier: "PRO", aiTrialEndsAt: new Date(now.getTime() + DAY) }), TRIALS.PRO_AI);
  assert.equal(limitsOf({ plan: "TRIAL", tier: "PRO", aiTrialEndsAt: new Date(now.getTime() - DAY) }), TRIALS.PRO);
  assert.equal(limitsOf({ plan: "INACTIVE", tier: "PRO_AI" }).maxCompanies, 0);
  assert.ok(TRIALS.PRO_AI.aiVideosPerMonth < TIERS.PRO_AI.aiVideosPerMonth);
  assert.equal(TIERS.PRO_AI.mcp, true);
  assert.equal(TIERS.PRO.mcp, false);
});

test("carryOver: converte os dias pagos pelo preço", () => {
  const now = new Date("2026-12-18T00:00:00Z");
  const until = new Date(now.getTime() + 39 * DAY);
  const converted = carryOver(until, "PRO", "PRO_AI", now);
  assert.equal(Math.round((converted.getTime() - now.getTime()) / DAY), Math.round(39 * 49.9 / 155.9));
  assert.equal(carryOver(until, "PRO", "PRO", now), until);
  // Pro + IA pedido durante o teste: cobra na hora. Pro durante o teste: só no fim do teste.
  assert.equal(deferredStartDate("TRIAL", null, now, until, "PRO_AI"), undefined);
  assert.equal(deferredStartDate("TRIAL", null, now, until, "PRO"), until);
});

test("teste do Pro + IA: 7 dias, uma vez, só durante o teste", async () => {
  const { workspace } = await seedWorkspace({ plan: "TRIAL" });
  const trialEndsAt = new Date(Date.now() + 14 * DAY);
  await db.workspace.update({ where: { id: workspace.id }, data: { trialEndsAt } });
  await startAiTrial(workspace.id);
  const w = await ws(workspace.id);
  assert.ok(w.aiTrialEndsAt && Math.abs(w.aiTrialEndsAt.getTime() - Date.now() - 7 * DAY) < 60_000);
  assert.equal(w.trialEndsAt?.getTime(), trialEndsAt.getTime()); // não encurta o teste do Pro
  assert.equal(limitsOf(w).label, TRIALS.PRO_AI.label);
  await assert.rejects(startAiTrial(workspace.id), BillingError);

  const { workspace: paid } = await seedWorkspace({ plan: "PRO" });
  await assert.rejects(startAiTrial(paid.id), BillingError);
});

test("cartão anual do Pro + IA: cobra a cada 12 meses e libera o Pro + IA", async () => {
  const { workspace } = await seedWorkspace({ plan: "INACTIVE" });
  let body: Record<string, unknown> = {};
  mockFetch([[/\/preapproval$/, (_u, init) => {
    body = JSON.parse(String(init?.body));
    return { id: `${workspace.id}-y`, status: "authorized", external_reference: workspace.id, next_payment_date: new Date(Date.now() + 365 * DAY).toISOString() } satisfies Preapproval;
  }]]);
  assert.equal(await subscribeWithCard(workspace.id, "c@gmail.com", "tok", undefined, { tier: "PRO_AI", cycle: "YEARLY" }), "PRO");
  const rec = body.auto_recurring as Record<string, unknown>;
  assert.deepEqual([rec.frequency, rec.frequency_type, rec.transaction_amount], [12, "months", 1559]);
  assert.match(String(body.reason), /Pro \+ IA anual/);
  const w = await ws(workspace.id);
  assert.equal(w.tier, "PRO_AI");
  const sub = await db.subscription.findUniqueOrThrow({ where: { workspaceId: workspace.id } });
  assert.deepEqual([sub.tier, sub.cycle], ["PRO_AI", "YEARLY"]);
});

test("trocar de Pro mensal para Pro + IA: nova assinatura com os dias convertidos e a antiga cancelada", async () => {
  const { workspace } = await seedWorkspace({ plan: "PRO" });
  const paidUntil = new Date(Date.now() + 20 * DAY);
  await db.subscription.create({ data: { workspaceId: workspace.id, externalId: `${workspace.id}-old`, status: "AUTHORIZED", currentPeriodEnd: paidUntil } });
  let body: Record<string, unknown> = {};
  const calls = mockFetch([
    [/\/preapproval$/, (_u, init) => {
      body = JSON.parse(String(init?.body));
      const start = (body.auto_recurring as { start_date: string }).start_date;
      return { id: `${workspace.id}-new`, status: "authorized", external_reference: workspace.id, next_payment_date: start } satisfies Preapproval;
    }],
    [/\/preapproval\/.+-old$/, () => ({ id: `${workspace.id}-old`, status: "cancelled", external_reference: workspace.id })],
  ]);
  // Mesmo plano e ciclo: não assina de novo.
  await assert.rejects(subscribeWithCard(workspace.id, "c@gmail.com", "tok"), BillingError);
  await subscribeWithCard(workspace.id, "c@gmail.com", "tok", undefined, { tier: "PRO_AI", cycle: "MONTHLY" });
  const start = new Date((body.auto_recurring as { start_date: string }).start_date);
  const days = (start.getTime() - Date.now()) / DAY;
  assert.ok(days > 5.9 && days < 6.9, `20 dias de Pro ≈ 6,4 de Pro + IA (veio ${days})`);
  assert.ok(calls.some((c) => c.method === "PUT" && c.url.endsWith("-old")));
  const sub = await db.subscription.findUniqueOrThrow({ where: { workspaceId: workspace.id } });
  assert.deepEqual([sub.externalId, sub.status, sub.tier], [`${workspace.id}-new`, "AUTHORIZED", "PRO_AI"]);
  assert.equal((await ws(workspace.id)).tier, "PRO_AI");
});

test("Pix anual do Pro + IA: 12 meses, 10 mensalidades", async () => {
  const { workspace, user } = await seedWorkspace({ plan: "INACTIVE" });
  let created: MpPayment | null = null;
  const bodies: Record<string, unknown>[] = [];
  mockFetch([[/\/v1\/payments$/, (_u, init) => {
    const b = JSON.parse(String(init?.body));
    bodies.push(b);
    created = { id: `${Date.now()}`, status: "pending", external_reference: b.external_reference,
      point_of_interaction: { transaction_data: { qr_code: "x", qr_code_base64: "y" } } };
    return created;
  }]]);
  const pix = await createPixCharge(workspace.id, { email: user.email }, new Date(), { tier: "PRO_AI", cycle: "YEARLY" });
  assert.equal(bodies[0].transaction_amount, 1559);
  assert.deepEqual([pix.months, pix.tier], [12, "PRO_AI"]);
  const now = new Date();
  await applyPixPayment({ ...created!, status: "approved" }, now);
  const w = await ws(workspace.id);
  assert.deepEqual([w.plan, w.tier], ["PRO", "PRO_AI"]);
  const months = (w.pixPaidUntil!.getFullYear() - now.getFullYear()) * 12 + w.pixPaidUntil!.getMonth() - now.getMonth();
  assert.equal(months, 12);
});
