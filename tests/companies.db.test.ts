// Testes de integração com PostgreSQL (precisa de DATABASE_URL e `prisma migrate deploy`).
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { after, before, test } from "node:test";
import {
  connectDiscoveredAccounts, createCompany, deleteCompany, disconnectAccount, listAccounts, listCompanies,
  NotFoundError, renameCompany,
} from "@/lib/companies";
import { decrypt } from "@/lib/crypto";
import { db } from "@/lib/db";
import { LimitError } from "@/lib/limits";

async function newWorkspace(plan: "FREE" | "PRO" = "FREE") {
  const id = crypto.randomUUID();
  const user = await db.user.create({ data: { id, name: "Teste", email: `${id}@teste.local` } });
  const ws = await db.workspace.create({
    data: { name: "WS", plan, memberships: { create: { userId: user.id, role: "OWNER" } } },
  });
  return ws.id;
}

let free: string, pro: string, other: string;
before(async () => {
  [free, pro, other] = await Promise.all([newWorkspace("FREE"), newWorkspace("PRO"), newWorkspace("PRO")]);
});
after(async () => {
  await db.workspace.deleteMany({ where: { id: { in: [free, pro, other] } } });
  await db.user.deleteMany({ where: { email: { endsWith: "@teste.local" } } });
  await db.$disconnect();
});

test("plano grátis permite até 2 empresas", async () => {
  await createCompany(free, "Primeira");
  await createCompany(free, "Segunda");
  await assert.rejects(createCompany(free, "Terceira"), LimitError);
  assert.equal((await listCompanies(free)).length, 2);
});

test("não deixa mexer em empresa de outro workspace", async () => {
  const c = await createCompany(other, "Do vizinho");
  await assert.rejects(renameCompany(pro, c.id, "Invadida"), NotFoundError);
  await assert.rejects(deleteCompany(pro, c.id), NotFoundError);
  await assert.rejects(listAccounts(pro, c.id), NotFoundError);
  await assert.rejects(connectDiscoveredAccounts(pro, c.id, []), NotFoundError);
  assert.equal((await db.company.findUnique({ where: { id: c.id } }))?.name, "Do vizinho");
});

test("conecta contas com tokens criptografados e atualiza ao reconectar", async () => {
  const c = await createCompany(pro, "Loja");
  const found = [
    { platform: "FACEBOOK" as const, externalId: "p1", name: "Loja", accessToken: "tok-fb-1" },
    { platform: "X" as const, externalId: "x1", name: "@loja", accessToken: "tok-x", refreshToken: "ref-x", expiresAt: new Date(Date.now() + 3600e3) },
  ];
  const r = await connectDiscoveredAccounts(pro, c.id, found);
  assert.equal(r.accepted.length, 2);

  const rows = await db.socialAccount.findMany({ where: { companyId: c.id }, orderBy: { platform: "asc" } });
  assert.equal(rows.length, 2);
  for (const row of rows) assert.ok(!row.accessTokenEnc.includes("tok-"), "token salvo em texto puro");
  assert.equal(decrypt(rows[0].accessTokenEnc), "tok-fb-1");
  assert.equal(decrypt(rows[1].refreshTokenEnc!), "ref-x");

  await connectDiscoveredAccounts(pro, c.id, [{ ...found[0], accessToken: "tok-fb-2", name: "Loja Nova" }]);
  const fb = await db.socialAccount.findFirstOrThrow({ where: { companyId: c.id, platform: "FACEBOOK" } });
  assert.equal(decrypt(fb.accessTokenEnc), "tok-fb-2");
  assert.equal(fb.name, "Loja Nova");
  assert.equal(await db.socialAccount.count({ where: { companyId: c.id } }), 2);

  const listed = await listAccounts(pro, c.id);
  assert.ok(listed.every((a) => !("accessTokenEnc" in a)), "listAccounts não pode expor tokens");
});

test("desconectar e excluir respeitam o workspace", async () => {
  const mine = await createCompany(pro, "Minha");
  await connectDiscoveredAccounts(pro, mine.id, [{ platform: "TIKTOK", externalId: "t1", name: "TT", accessToken: "a" }]);
  const acc = await db.socialAccount.findFirstOrThrow({ where: { companyId: mine.id } });

  await assert.rejects(disconnectAccount(other, acc.id), NotFoundError);
  await disconnectAccount(pro, acc.id);
  assert.equal(await db.socialAccount.count({ where: { companyId: mine.id } }), 0);

  await connectDiscoveredAccounts(pro, mine.id, [{ platform: "TIKTOK", externalId: "t2", name: "TT", accessToken: "a" }]);
  await deleteCompany(pro, mine.id);
  assert.equal(await db.socialAccount.count({ where: { companyId: mine.id } }), 0);
});

test("plano grátis não salva X ao conectar", async () => {
  const [c] = await listCompanies(free);
  const r = await connectDiscoveredAccounts(free, c.id, [{ platform: "X", externalId: "x9", name: "@x", accessToken: "a" }]);
  assert.equal(r.accepted.length, 0);
  assert.equal(r.skipped.length, 1);
});
