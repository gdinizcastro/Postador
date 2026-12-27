// Painel de administração: quem entra, cookie do código, usuários, planos, desativar e apagar.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { AdminError, createUser, deleteUser, isAdminEmail, needsStepUp, resetTwoFactor, setUserActive, setWorkspacePlan, stepUpValid, stepUpValue } from "@/lib/admin";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { createPost } from "@/lib/posts";
import { closeQueue, publishQueue } from "@/lib/queue";
import { DISABLED_MESSAGE, processPost } from "@/worker/process-post";
import { cleanup, fileExists, seedMedia, seedWorkspace, TEST_EMAIL_DOMAIN } from "./helpers";

after(async () => {
  await db.adminLog.deleteMany({});
  await cleanup();
  await closeQueue();
  await db.$disconnect();
});

test("só e-mails de ADMIN_EMAILS são administradores", () => {
  const old = env.ADMIN_EMAILS;
  env.ADMIN_EMAILS = " Dono@Exemplo.com , outro@exemplo.com";
  assert.equal(isAdminEmail("dono@exemplo.com"), true);
  assert.equal(isAdminEmail("OUTRO@exemplo.com"), true);
  assert.equal(isAdminEmail("cliente@exemplo.com"), false);
  env.ADMIN_EMAILS = "";
  assert.equal(isAdminEmail("dono@exemplo.com"), false);
  env.ADMIN_EMAILS = old;
});

test("cookie do código vale só para o mesmo usuário e por 12 horas", () => {
  const now = Date.now();
  const v = stepUpValue("usuario-1", now);
  assert.equal(stepUpValid(v, "usuario-1", now), true);
  assert.equal(stepUpValid(v, "usuario-2", now), false);
  assert.equal(stepUpValid(v, "usuario-1", now + 13 * 3600_000), false);
  assert.equal(stepUpValid(v.replace(/.$/, (c) => (c === "A" ? "B" : "A")), "usuario-1", now), false);
  assert.equal(stepUpValid(undefined, "usuario-1", now), false);
});

test("duas etapas é opcional: o painel só pede o código a quem ativou", () => {
  const id = "usuario-1";
  assert.equal(needsStepUp({ id, twoFactorEnabled: false }, undefined), false);
  assert.equal(needsStepUp({ id, twoFactorEnabled: null }, undefined), false);
  assert.equal(needsStepUp({ id, twoFactorEnabled: true }, undefined), true);
  assert.equal(needsStepUp({ id, twoFactorEnabled: true }, stepUpValue("usuario-2")), true);
  assert.equal(needsStepUp({ id, twoFactorEnabled: true }, stepUpValue(id)), false);
});

test("desligar duas etapas de um cliente: apaga o segredo, registra e não vale para administradores", async () => {
  const admin = await seedWorkspace();
  const s = await seedWorkspace();
  await assert.rejects(resetTwoFactor(admin.user.id, s.user.id), AdminError); // não usa
  const enable = async (userId: string) => {
    await db.user.update({ where: { id: userId }, data: { twoFactorEnabled: true } });
    await db.twoFactor.create({ data: { id: userId, userId, secret: "x", backupCodes: "x" } });
  };
  await enable(s.user.id);
  await enable(admin.user.id);
  await resetTwoFactor(admin.user.id, s.user.id);
  assert.equal((await db.user.findUniqueOrThrow({ where: { id: s.user.id } })).twoFactorEnabled, false);
  assert.equal(await db.twoFactor.count({ where: { userId: s.user.id } }), 0);
  assert.equal(await db.adminLog.count({ where: { adminId: admin.user.id, targetId: s.user.id } }), 1);

  const old = env.ADMIN_EMAILS;
  env.ADMIN_EMAILS = admin.user.email;
  await assert.rejects(resetTwoFactor(s.user.id, admin.user.id), AdminError);
  env.ADMIN_EMAILS = old;
  assert.equal(await db.twoFactor.count({ where: { userId: admin.user.id } }), 1);
});

test("criar usuário: conta com senha em teste grátis; e-mail repetido é recusado", async () => {
  const admin = await seedWorkspace();
  const email = `novo-${Date.now()}${TEST_EMAIL_DOMAIN}`;
  const u = await createUser(admin.user.id, { name: "Cliente Novo", email, password: "senha-forte-1" });
  const ws = await db.workspace.findFirstOrThrow({ where: { memberships: { some: { userId: u.id } } } });
  assert.equal(ws.plan, "TRIAL");
  assert.ok(ws.trialEndsAt && ws.trialEndsAt > new Date());
  assert.ok(await db.account.findFirst({ where: { userId: u.id, providerId: "credential" } }));
  await assert.rejects(createUser(admin.user.id, { name: "X", email, password: "senha-forte-1" }), AdminError);
  await assert.rejects(createUser(admin.user.id, { name: "X", email: "invalido", password: "senha-forte-1" }), AdminError);
  assert.equal(await db.adminLog.count({ where: { action: "criar usuário", targetId: u.id } }), 1);
});

test("mudar plano: teste, Pro à mão com data (sem aviso de renovação) e sem plano", async () => {
  const admin = await seedWorkspace();
  const { workspace } = await seedWorkspace({ plan: "INACTIVE" });
  await setWorkspacePlan(admin.user.id, workspace.id, "TRIAL");
  let ws = await db.workspace.findUniqueOrThrow({ where: { id: workspace.id } });
  assert.equal(ws.plan, "TRIAL");
  assert.ok(ws.trialEndsAt!.getTime() > Date.now() + 13 * 86_400_000);

  await assert.rejects(setWorkspacePlan(admin.user.id, workspace.id, "PRO"), AdminError);
  const until = new Date(Date.now() + 30 * 86_400_000);
  await setWorkspacePlan(admin.user.id, workspace.id, "PRO", until);
  ws = await db.workspace.findUniqueOrThrow({ where: { id: workspace.id } });
  assert.equal(ws.plan, "PRO");
  assert.equal(ws.pixPaidUntil?.getTime(), until.getTime());
  assert.equal(ws.pixReminderSentFor?.getTime(), until.getTime());

  await setWorkspacePlan(admin.user.id, workspace.id, "INACTIVE");
  ws = await db.workspace.findUniqueOrThrow({ where: { id: workspace.id } });
  assert.equal(ws.plan, "INACTIVE");
  assert.equal(ws.pixPaidUntil, null);
  await assert.rejects(setWorkspacePlan(admin.user.id, workspace.id, "TRIAL", new Date(Date.now() - 1000)), AdminError);
});

test("com assinatura ativa no cartão, não deixa tirar do Pro sem cancelar", async () => {
  const admin = await seedWorkspace();
  const { workspace } = await seedWorkspace({ plan: "PRO" });
  await db.subscription.create({ data: { workspaceId: workspace.id, externalId: `pre-${Date.now()}`, status: "AUTHORIZED" } });
  await assert.rejects(setWorkspacePlan(admin.user.id, workspace.id, "INACTIVE"), /Cancele a assinatura/);
});

test("desativar: encerra as sessões, retém os posts; ativar volta ao normal", async () => {
  const admin = await seedWorkspace();
  const s = await seedWorkspace({ platforms: ["FACEBOOK"] });
  await db.session.create({ data: { id: crypto.randomUUID(), token: crypto.randomUUID(), userId: s.user.id, expiresAt: new Date(Date.now() + 86_400_000) } });
  const media = await seedMedia(s.workspace.id);
  const post = await createPost(s.workspace.id, {
    companyId: s.company.id, createdById: s.user.id, caption: "Oi", mediaId: media.id,
    scheduledAt: new Date(Date.now() + 3600_000), accountIds: [s.accounts.FACEBOOK.id],
  });
  await assert.rejects(setUserActive(admin.user.id, admin.user.id, false), AdminError);
  await setUserActive(admin.user.id, s.user.id, false);
  assert.equal((await db.user.findUniqueOrThrow({ where: { id: s.user.id } })).banned, true);
  assert.equal(await db.session.count({ where: { userId: s.user.id } }), 0);

  await processPost(post.id, { lastAttempt: true });
  const t = await db.postTarget.findFirstOrThrow({ where: { postId: post.id } });
  assert.equal(t.status, "FAILED");
  assert.equal(t.error, DISABLED_MESSAGE);
  assert.equal(fileExists(media.fileName), true); // nada apagado

  await setUserActive(admin.user.id, s.user.id, true);
  assert.equal((await db.user.findUniqueOrThrow({ where: { id: s.user.id } })).banned, false);
  await (await publishQueue().getJob(post.id))?.remove();
});

test("apagar: some o usuário, o workspace, os posts e as mídias; não apaga a si mesmo", async () => {
  const admin = await seedWorkspace();
  const s = await seedWorkspace({ platforms: ["FACEBOOK"] });
  const media = await seedMedia(s.workspace.id);
  const post = await createPost(s.workspace.id, {
    companyId: s.company.id, createdById: s.user.id, caption: "Oi", mediaId: media.id,
    scheduledAt: new Date(Date.now() + 3600_000), accountIds: [s.accounts.FACEBOOK.id],
  });
  assert.ok(await publishQueue().getJob(post.id));
  await assert.rejects(deleteUser(admin.user.id, admin.user.id), AdminError);
  await deleteUser(admin.user.id, s.user.id);
  assert.equal(await db.user.findUnique({ where: { id: s.user.id } }), null);
  assert.equal(await db.workspace.findUnique({ where: { id: s.workspace.id } }), null);
  assert.equal(await db.post.findUnique({ where: { id: post.id } }), null);
  assert.equal(fileExists(media.fileName), false);
  assert.equal(await publishQueue().getJob(post.id), undefined);
});

test("contas que mais usam: ordena pela proporção do limite e marca quem passou", async () => {
  const heavyWs = await seedWorkspace();
  const lightWs = await seedWorkspace();
  const { HEAVY, heavyUsage } = await import("@/lib/admin");
  await db.media.create({ data: { workspaceId: heavyWs.workspace.id, fileName: `heavy-${crypto.randomUUID()}.mp4`, mime: "video/mp4", kind: "VIDEO", size: 2_000_000_000 } });
  await db.media.create({ data: { workspaceId: heavyWs.workspace.id, fileName: `heavy-${crypto.randomUUID()}.mp4`, mime: "video/mp4", kind: "VIDEO", size: 2_000_000_000 } });
  await db.media.create({ data: { workspaceId: heavyWs.workspace.id, fileName: `heavy-${crypto.randomUUID()}.mp4`, mime: "video/mp4", kind: "VIDEO", size: 2_000_000_000 } });
  await db.media.create({ data: { workspaceId: lightWs.workspace.id, fileName: `light-${crypto.randomUUID()}.jpg`, mime: "image/jpeg", kind: "IMAGE", size: 1_000_000 } });
  const rows = await heavyUsage(new Date(), 1000);
  const h = rows.find((r) => r.workspaceId === heavyWs.workspace.id)!;
  const l = rows.find((r) => r.workspaceId === lightWs.workspace.id)!;
  assert.ok(h.score >= 1, "6 GB enviados passa do limite de 5 GB");
  assert.equal(h.upload30, 6_000_000_000);
  assert.ok(h.email?.includes("@"));
  assert.ok(l.score < 0.01);
  assert.ok(rows.indexOf(h) < rows.indexOf(l));
  assert.equal(HEAVY.posts30, 300);
});
