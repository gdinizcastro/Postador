import assert from "node:assert/strict";
import crypto from "node:crypto";
import { after, test } from "node:test";
import { connectDiscoveredAccounts, createCompany } from "@/lib/companies";
import { db } from "@/lib/db";
import { findDeletionRequest, handleMetaDataDeletion, removeMetaUserAccounts } from "@/lib/meta-privacy";
import { parseMetaSignedRequest, signMetaRequest } from "@/lib/social/meta-signed-request";

const SECRET = "segredo-do-app";

test("aceita signed_request assinado com o App Secret", () => {
  const s = signMetaRequest({ algorithm: "HMAC-SHA256", user_id: "123", issued_at: 1 }, SECRET);
  assert.equal(parseMetaSignedRequest(s, SECRET)?.user_id, "123");
});

test("recusa assinatura errada, formato inválido e algoritmo diferente", () => {
  const s = signMetaRequest({ algorithm: "HMAC-SHA256", user_id: "123" }, "outro");
  assert.equal(parseMetaSignedRequest(s, SECRET), null);
  assert.equal(parseMetaSignedRequest("abc", SECRET), null);
  assert.equal(parseMetaSignedRequest(null, SECRET), null);
  assert.equal(parseMetaSignedRequest(signMetaRequest({ algorithm: "none", user_id: "1" }, SECRET), SECRET), null);
  assert.equal(parseMetaSignedRequest(signMetaRequest({ algorithm: "HMAC-SHA256", user_id: "1" }, SECRET), ""), null);
});

const ids: string[] = [];
after(async () => {
  await db.workspace.deleteMany({ where: { id: { in: ids } } });
  await db.user.deleteMany({ where: { email: { endsWith: "@meta.teste.local" } } });
  await db.dataDeletionRequest.deleteMany({ where: { providerUserId: { startsWith: "meta-test-" } } });
  await db.$disconnect();
});

test("exclusão apaga só as contas Meta daquele usuário e gera código", async () => {
  const uid = crypto.randomUUID();
  await db.user.create({ data: { id: uid, name: "T", email: `${uid}@meta.teste.local` } });
  const ws = await db.workspace.create({ data: { name: "W", plan: "PRO", memberships: { create: { userId: uid } } } });
  ids.push(ws.id);
  const c = await createCompany(ws.id, "Loja");
  const metaUser = `meta-test-${uid}`;
  await connectDiscoveredAccounts(ws.id, c.id, [
    { platform: "FACEBOOK", externalId: "p1", name: "Página", accessToken: "a", providerUserId: metaUser },
    { platform: "INSTAGRAM", externalId: "i1", name: "@ig", accessToken: "a", providerUserId: metaUser },
    { platform: "FACEBOOK", externalId: "p2", name: "Outra pessoa", accessToken: "a", providerUserId: `${metaUser}-x` },
    { platform: "TIKTOK", externalId: "t1", name: "TT", accessToken: "a" },
  ]);

  const { code, deletedCount } = await handleMetaDataDeletion(metaUser);
  assert.equal(deletedCount, 2);
  const left = await db.socialAccount.findMany({ where: { companyId: c.id }, orderBy: { externalId: "asc" } });
  assert.deepEqual(left.map((a) => a.externalId), ["p2", "t1"]);
  const req = await findDeletionRequest(code);
  assert.equal(req?.status, "COMPLETED");
  assert.equal(req?.deletedCount, 2);

  assert.equal(await removeMetaUserAccounts(`${metaUser}-x`), 1);
});
