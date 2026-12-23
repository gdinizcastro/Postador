// Plano Agência: limites, preço, teste de 3 dias e escolha no checkout. Precisa de PostgreSQL.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { BillingError, startAgencyTrial, startAiTrial } from "@/lib/billing";
import { db } from "@/lib/db";
import { limitsOf, parseTier, priceOf, TIERS, TIER_ORDER, tierSlug, TRIALS } from "@/lib/plans";
import { cleanup, seedWorkspace } from "./helpers";

const DAY = 86_400_000;

after(async () => {
  await cleanup();
  await db.$disconnect();
});

test("Agência: grade de 14/12 e preço anual = 10 mensalidades", () => {
  const a = TIERS.AGENCY;
  assert.equal(a.priceBRL, 339.9);
  assert.equal(priceOf("AGENCY", "YEARLY"), 3399);
  assert.deepEqual(
    [a.maxCompanies, a.aiCaptionsPerMonth, a.aiImagesPerMonth, a.aiVideosPerMonth, a.aiAnalysesPerMonth, a.maxTeamMembers],
    [15, 500, 100, 25, 40, 15],
  );
  assert.equal(a.approvals, true);
  assert.equal(a.mcp, true);
  assert.equal(TIERS.PRO_AI.maxTeamMembers, 1);
  assert.equal(TIERS.PRO_AI.approvals, false);
  assert.equal(TRIALS.AGENCY.aiVideosPerMonth, 2);
  assert.ok(TRIALS.AGENCY.platforms.includes("X"), "o X é pago com créditos, também no teste");
});

test("Agência: escolha pela URL e ordem das telas", () => {
  assert.equal(parseTier("agencia"), "AGENCY");
  assert.equal(tierSlug("AGENCY"), "agencia");
  assert.deepEqual(TIER_ORDER, ["PRO", "PRO_AI", "AGENCY"]);
});

test("teste do Agência: 3 dias, uma vez, por cima do teste do Pro + IA", async () => {
  const { workspace } = await seedWorkspace({ plan: "TRIAL" });
  const trialEndsAt = new Date(Date.now() + 14 * DAY);
  await db.workspace.update({ where: { id: workspace.id }, data: { trialEndsAt } });
  await startAiTrial(workspace.id);
  await startAgencyTrial(workspace.id);
  const w = await db.workspace.findUniqueOrThrow({ where: { id: workspace.id } });
  assert.ok(w.agencyTrialEndsAt && Math.abs(w.agencyTrialEndsAt.getTime() - Date.now() - 3 * DAY) < 60_000);
  assert.equal(w.trialEndsAt?.getTime(), trialEndsAt.getTime());
  assert.equal(limitsOf(w), TRIALS.AGENCY);
  // Depois dos 3 dias volta ao teste do Pro + IA (que dura 7).
  assert.equal(limitsOf(w, new Date(Date.now() + 4 * DAY)), TRIALS.PRO_AI);
  await assert.rejects(startAgencyTrial(workspace.id), BillingError);

  const { workspace: paid } = await seedWorkspace({ plan: "PRO" });
  await assert.rejects(startAgencyTrial(paid.id), BillingError);
});
