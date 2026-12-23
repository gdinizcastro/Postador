import assert from "node:assert/strict";
import { test } from "node:test";
import { normalizeCompanyName, selectAccountsWithinPlan } from "@/lib/companies";
import { LimitError } from "@/lib/limits";
import { TIERS, TRIALS } from "@/lib/plans";
import type { DiscoveredAccount } from "@/lib/social/types";

const acc = (platform: DiscoveredAccount["platform"], externalId: string): DiscoveredAccount =>
  ({ platform, externalId, name: `${platform} ${externalId}`, accessToken: "t" });

// Plano com limite de contas (hoje nenhum plano tem; a regra continua valendo se voltar a ter).
const limited = { ...TRIALS.PRO, maxSocialAccounts: 3, platforms: TRIALS.PRO.platforms.filter((p) => p !== "X") };

test("recusa rede fora do plano e para no limite de contas", () => {
  const r = selectAccountsWithinPlan(limited, 1, new Set(), [
    acc("FACEBOOK", "1"), acc("INSTAGRAM", "2"), acc("FACEBOOK", "3"), acc("X", "4"),
  ]);
  assert.deepEqual(r.accepted.map((a) => a.externalId), ["1", "2"]);
  assert.deepEqual(r.skipped.map((s) => s.account.externalId), ["3", "4"]);
  assert.match(r.skipped[1].reason, /não está disponível/);
});

test("reconectar conta existente não conta no limite", () => {
  const r = selectAccountsWithinPlan(limited, 3, new Set(["FACEBOOK:1"]), [acc("FACEBOOK", "1"), acc("FACEBOOK", "9")]);
  assert.deepEqual(r.accepted.map((a) => a.externalId), ["1"]);
  assert.equal(r.skipped.length, 1);
});

test("Pro não tem limite de contas", () => {
  const r = selectAccountsWithinPlan(TIERS.PRO, 500, new Set(), [acc("FACEBOOK", "1"), acc("INSTAGRAM", "2")]);
  assert.equal(r.accepted.length, 2);
});

test("ignora contas repetidas na mesma resposta", () => {
  const r = selectAccountsWithinPlan(TIERS.PRO, 0, new Set(), [acc("X", "1"), acc("X", "1")]);
  assert.equal(r.accepted.length, 1);
});

test("valida o nome da empresa", () => {
  assert.equal(normalizeCompanyName("  Padaria   da  Ana "), "Padaria da Ana");
  assert.throws(() => normalizeCompanyName(" a "), LimitError);
  assert.throws(() => normalizeCompanyName("x".repeat(81)), LimitError);
});
