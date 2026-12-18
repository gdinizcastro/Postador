// Equipe do plano Agência: convites, vagas, papéis e acesso por empresa. Precisa de PostgreSQL.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { db } from "@/lib/db";
import { effectiveRole } from "@/lib/session-role";
import { acceptInvitation, findInvitation, inviteMember, leaveWorkspace, removeMember, TeamError, teamSeats, updateMember } from "@/lib/team";
import { can } from "@/lib/team-shared";
import { cleanup, seedWorkspace, TEST_EMAIL_DOMAIN } from "./helpers";

after(async () => {
  await cleanup();
  await db.$disconnect();
});

const agency = async () => {
  const seed = await seedWorkspace({ plan: "PRO", platforms: [] });
  await db.workspace.update({ where: { id: seed.workspace.id }, data: { tier: "AGENCY" } });
  return seed;
};
const newUser = (tag: string) => {
  const id = crypto.randomUUID();
  return db.user.create({ data: { id, name: tag, email: `${tag}-${id}${TEST_EMAIL_DOMAIN}` } });
};

test("papéis: o que cada um pode fazer", () => {
  assert.ok(can("OWNER", "billing"));
  assert.ok(!can("ADMIN", "billing") && can("ADMIN", "team") && can("ADMIN", "companies"));
  assert.ok(can("EDITOR", "publish") && !can("EDITOR", "companies") && !can("EDITOR", "team"));
  assert.ok(!can("VIEWER", "publish"));
  // Sem equipe no plano, quem não é dono só vê.
  assert.equal(effectiveRole("EDITOR", { plan: "PRO", tier: "PRO" }), "VIEWER");
  assert.equal(effectiveRole("EDITOR", { plan: "PRO", tier: "AGENCY" }), "EDITOR");
  assert.equal(effectiveRole("OWNER", { plan: "INACTIVE", tier: "PRO" }), "OWNER");
});

test("convite: só no Agência, e-mail igual, entra com o papel e as empresas escolhidas", async () => {
  const { user: owner, workspace, company } = await agency();
  const other = await db.company.create({ data: { name: "Outra", workspaceId: workspace.id } });
  const guest = await newUser("editor");

  const { token } = await inviteMember(workspace.id, owner, guest.email.toUpperCase(), { role: "EDITOR", allCompanies: false, companyIds: [company.id, "de-outro-workspace"] });
  const inv = await findInvitation(token);
  assert.equal(inv?.email, guest.email);
  assert.deepEqual(inv?.companyIds, [company.id]);

  const stranger = await newUser("intruso");
  await assert.rejects(acceptInvitation(token, stranger), TeamError);
  assert.equal(await acceptInvitation(token, guest), workspace.id);
  const m = await db.membership.findUniqueOrThrow({ where: { userId_workspaceId: { userId: guest.id, workspaceId: workspace.id } }, include: { companies: true } });
  assert.equal(m.role, "EDITOR");
  assert.equal(m.allCompanies, false);
  assert.deepEqual(m.companies.map((c) => c.companyId), [company.id]);
  // Link já usado não vale de novo.
  assert.equal(await findInvitation(token), null);

  // Administrador sempre vê todas; dono não pode ser alterado nem removido.
  await updateMember(workspace.id, m.id, { role: "ADMIN", allCompanies: false, companyIds: [other.id] });
  const admin = await db.membership.findUniqueOrThrow({ where: { id: m.id }, include: { companies: true } });
  assert.equal(admin.role, "ADMIN");
  assert.equal(admin.allCompanies, true);
  assert.equal(admin.companies.length, 0);
  const ownerM = await db.membership.findFirstOrThrow({ where: { workspaceId: workspace.id, role: "OWNER" } });
  await assert.rejects(updateMember(workspace.id, ownerM.id, { role: "VIEWER", allCompanies: true, companyIds: [] }), TeamError);
  await assert.rejects(removeMember(workspace.id, ownerM.id), TeamError);
  await assert.rejects(leaveWorkspace(owner.id, workspace.id), TeamError);

  await leaveWorkspace(guest.id, workspace.id);
  assert.equal(await db.membership.count({ where: { workspaceId: workspace.id } }), 1);
});

test("convite: fora do Agência não pode; limite de vagas conta convites pendentes", async () => {
  const { user, workspace } = await seedWorkspace({ plan: "PRO", platforms: [] });
  await assert.rejects(inviteMember(workspace.id, user, `x${TEST_EMAIL_DOMAIN}`, { role: "EDITOR", allCompanies: true, companyIds: [] }), TeamError);

  const { user: owner, workspace: ag } = await agency();
  for (let i = 0; i < 14; i++)
    await inviteMember(ag.id, owner, `p${i}${TEST_EMAIL_DOMAIN}`, { role: "VIEWER", allCompanies: true, companyIds: [] });
  assert.equal((await teamSeats(ag.id)).used, 15);
  await assert.rejects(inviteMember(ag.id, owner, `p99${TEST_EMAIL_DOMAIN}`, { role: "VIEWER", allCompanies: true, companyIds: [] }), /15 pessoas/);
  // Reenviar para o mesmo e-mail substitui o convite (não ocupa outra vaga).
  await inviteMember(ag.id, owner, `p0${TEST_EMAIL_DOMAIN}`, { role: "EDITOR", allCompanies: true, companyIds: [] });
  assert.equal((await teamSeats(ag.id)).used, 15);
  // Sem nenhuma empresa escolhida e sem "todas": erro claro.
  await db.invitation.deleteMany({ where: { workspaceId: ag.id } });
  await assert.rejects(inviteMember(ag.id, owner, `q${TEST_EMAIL_DOMAIN}`, { role: "EDITOR", allCompanies: false, companyIds: [] }), /pelo menos uma empresa/);
});
