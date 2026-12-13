import assert from "node:assert/strict";
import { test } from "node:test";
import { mapLegacyAccounts } from "@/lib/legacy-import";

test("converte o accounts.json do protótipo", () => {
  const { accounts, errors } = mapLegacyAccounts([
    { id: "fb:111", platform: "facebook", name: "Loja", sub: "Página do Facebook", pageId: "111", token: "a" },
    { id: "ig:222", platform: "instagram", name: "@loja", sub: "via Página Loja", igId: "222", token: "a" },
    { id: "tt:abc", platform: "tiktok", name: "Loja TT", openId: "abc", token: "b", refresh: "r", expiresAt: 1_800_000_000_000 },
    { id: "x:999", platform: "x", name: "@loja", token: "c", refresh: "rx", expiresAt: 1_800_000_000_000 },
    { id: "y:1", platform: "orkut", name: "Velha", token: "d" },
    { id: "fb:2", platform: "facebook", name: "Sem token" },
  ]);
  assert.deepEqual(accounts.map((a) => `${a.platform}:${a.externalId}`), ["FACEBOOK:111", "INSTAGRAM:222", "TIKTOK:abc", "X:999"]);
  assert.equal(accounts[2].refreshToken, "r");
  assert.equal(accounts[3].expiresAt?.getTime(), 1_800_000_000_000);
  assert.equal(errors.length, 2);
});

test("arquivo inválido não quebra", () => {
  assert.equal(mapLegacyAccounts({}).accounts.length, 0);
});
