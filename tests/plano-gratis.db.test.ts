// Plano Grátis: limites (empresa, redes, agendamentos, arquivo, IA, API) e o que acontece com quem tem mais do que cabe.
import assert from "node:assert/strict";
import { after, afterEach, before, test } from "node:test";
import { GET as me } from "@/app/api/v1/me/route";
import { POST as createPostRoute } from "@/app/api/v1/posts/route";
import { createApiKey } from "@/lib/api/keys";
import { aiUsageThisMonth } from "@/lib/ai-captions";
import { expireTrials } from "@/lib/billing";
import { connectDiscoveredAccounts, createCompany } from "@/lib/companies";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { ACCOUNT_OUT_MESSAGE, EXCESS_HELD_MESSAGE, holdExcessPosts, LimitError, usableAccounts } from "@/lib/limits";
import { FREE_LIMITS, limitsOf, TIERS, TRIALS } from "@/lib/plans";
import { cancelPost, createPost, retryPost } from "@/lib/posts";
import { closeQueue, publishQueue } from "@/lib/queue";
import { closeRateLimit } from "@/lib/rate-limit";
import { processPost } from "@/worker/process-post";
import type { Platform } from "@/generated/prisma/enums";
import { cleanup, happyRoutes, mockFetch, restoreFetch, seedMedia, seedWorkspace } from "./helpers";

before(() => { env.API_ENABLED = "true"; });
afterEach(restoreFetch);
after(async () => {
  env.API_ENABLED = undefined;
  const posts = await db.post.findMany({ where: { company: { workspace: { name: "WS" } } }, select: { id: true } });
  for (const p of posts) await (await publishQueue().getJob(p.id))?.remove().catch(() => {});
  await cleanup();
  await closeQueue();
  closeRateLimit();
  await db.$disconnect();
});

type Seed = Awaited<ReturnType<typeof seedWorkspace>>;
const hours = (n: number) => new Date(Date.now() + n * 3600_000);
async function post(s: Seed, platforms: Platform[], at = hours(1)) {
  const media = await seedMedia(s.workspace.id);
  return createPost(s.workspace.id, { companyId: s.company.id, createdById: s.user.id, caption: "Oi", mediaId: media.id,
    scheduledAt: at, accountIds: platforms.map((p) => s.accounts[p].id) });
}
const toFree = (id: string) => db.workspace.update({ where: { id }, data: { plan: "FREE" } });
const byId = (id: string) => db.post.findUniqueOrThrow({ where: { id }, include: { targets: true } });

test("limites do Grátis e a API em todos os planos, do menor para o maior", () => {
  const f = limitsOf({ plan: "FREE", tier: "AGENCY" });
  assert.equal(f, FREE_LIMITS);
  assert.deepEqual([f.maxCompanies, f.maxSocialAccounts, f.maxScheduledAtOnce, f.maxUploadMB], [1, 2, 10, 50]);
  assert.deepEqual([f.aiCaptionsPerMonth, f.aiImagesPerMonth, f.aiVideosPerMonth, f.aiAnalysesPerMonth], [0, 0, 0, 0]);
  assert.deepEqual([f.mcp, f.canva, f.approvals, f.maxTeamMembers], [false, false, false, 1]);
  const order = [FREE_LIMITS, TRIALS.PRO, TIERS.PRO, TIERS.PRO_AI, TIERS.AGENCY];
  for (const key of ["apiPostsPerMonth", "automationRequestsPerMinute"] as const)
    for (let i = 1; i < order.length; i++) assert.ok(order[i][key] > order[i - 1][key], `${key}: ${order[i].label}`);
});

test("uma empresa e duas contas de redes; a terceira não conecta; sem IA", async () => {
  const s = await seedWorkspace({ plan: "FREE", platforms: ["FACEBOOK"] });
  await assert.rejects(createCompany(s.workspace.id, "Outra"), LimitError);
  const found = (["BLUESKY", "TIKTOK", "X"] as Platform[]).map((platform) => ({ platform, externalId: `${platform}-n`, name: platform, accessToken: "t" }));
  const r = await connectDiscoveredAccounts(s.workspace.id, s.company.id, found);
  assert.deepEqual(r.accepted.map((a) => a.platform), ["BLUESKY"]);
  assert.equal(r.skipped.length, 2);
  assert.equal((await aiUsageThisMonth(s.workspace.id)).limit, 0);
});

test("10 agendamentos ao mesmo tempo; a vaga libera quando um sai da fila", async () => {
  const s = await seedWorkspace({ plan: "FREE", platforms: ["FACEBOOK"] });
  const posts = [];
  for (let i = 0; i < 10; i++) posts.push(await post(s, ["FACEBOOK"], hours(i + 1)));
  await assert.rejects(post(s, ["FACEBOOK"]), (e) => e instanceof LimitError && /até 10/.test(e.message));
  await cancelPost(s.workspace.id, posts[0].id);
  await post(s, ["FACEBOOK"]);
});

test("fim do teste: vai para o Grátis e só as 2 primeiras contas publicam", async () => {
  const s = await seedWorkspace({ plan: "TRIAL", platforms: ["FACEBOOK", "INSTAGRAM", "TIKTOK"] });
  const both = await post(s, ["FACEBOOK", "TIKTOK"]);
  const onlyOut = await post(s, ["TIKTOK"]);
  await db.workspace.update({ where: { id: s.workspace.id }, data: { trialEndsAt: hours(-1) } });
  await expireTrials();
  const ws = await db.workspace.findUniqueOrThrow({ where: { id: s.workspace.id } });
  assert.equal(ws.plan, "FREE");
  assert.deepEqual(await usableAccounts(ws.id, ws), new Set([s.accounts.FACEBOOK.id, s.accounts.INSTAGRAM.id]));
  await assert.rejects(post(s, ["TIKTOK"]), LimitError);

  // Na hora marcada: a conta que vale publica, a outra fica com o motivo.
  const calls = mockFetch(happyRoutes());
  await processPost(both.id, { lastAttempt: true }).catch(() => {});
  await processPost(onlyOut.id, { lastAttempt: true });
  const p = await byId(both.id);
  assert.equal(p.status, "PARTIAL");
  assert.equal(p.targets.find((t) => t.socialAccountId === s.accounts.FACEBOOK.id)!.status, "PUBLISHED");
  assert.equal(p.targets.find((t) => t.socialAccountId === s.accounts.TIKTOK.id)!.error, ACCOUNT_OUT_MESSAGE);
  assert.equal((await byId(onlyOut.id)).status, "FAILED");
  assert.ok(!calls.some((c) => /tiktok/.test(c.url)));

  // Desconectou uma das que valiam: a próxima entra no lugar.
  await db.socialAccount.delete({ where: { id: s.accounts.INSTAGRAM.id } });
  assert.ok((await usableAccounts(ws.id, ws))!.has(s.accounts.TIKTOK.id));
});

test("agendamentos a mais ficam retidos, sem apagar; ao assinar, voltam na data marcada", async () => {
  const s = await seedWorkspace({ plan: "PRO", platforms: ["FACEBOOK"] });
  const posts = [];
  for (let i = 0; i < 12; i++) posts.push(await post(s, ["FACEBOOK"], hours(24 + i)));
  await holdExcessPosts();
  assert.equal(await db.post.count({ where: { companyId: s.company.id, status: "SCHEDULED" } }), 12, "plano pago não é afetado");
  await toFree(s.workspace.id);
  await holdExcessPosts();
  assert.equal(await db.post.count({ where: { companyId: s.company.id, status: "SCHEDULED" } }), 10);
  const last = await byId(posts[11].id);
  assert.equal(last.status, "FAILED");
  assert.equal(last.targets[0].error, EXCESS_HELD_MESSAGE);
  assert.equal(await publishQueue().getJob(last.id), undefined);
  await assert.rejects(retryPost(s.workspace.id, last.id), LimitError);

  await db.workspace.update({ where: { id: s.workspace.id }, data: { plan: "PRO" } });
  await retryPost(s.workspace.id, last.id);
  const back = await byId(last.id);
  assert.equal(back.status, "SCHEDULED");
  assert.equal(back.scheduledAt.getTime(), last.scheduledAt.getTime());
});

test("API no Grátis: mostra os limites, publica nas contas do plano e para no limite do mês", async () => {
  const s = await seedWorkspace({ plan: "FREE", platforms: ["FACEBOOK", "BLUESKY", "THREADS"] });
  const { key, id: apiKeyId } = await createApiKey(s.workspace.id, s.user.id, { name: "wordpress" });
  const headers = { authorization: `Bearer ${key}`, "content-type": "application/json" };
  const extra = { params: Promise.resolve({}) };
  const info = await (await me(new Request("https://postador.test/api/v1/me", { headers }), extra)).json();
  assert.equal(info.plan, "Grátis");
  assert.deepEqual(info.posts_this_month, { used: 0, limit: 20 });
  assert.deepEqual(info.scheduled_now, { used: 0, limit: 10 });
  assert.equal(info.max_upload_mb, 50);

  const send = async (platform: Platform) => {
    const m = await seedMedia(s.workspace.id);
    const body = JSON.stringify({ company_id: s.company.id, media_id: m.id, caption: "Oi", account_ids: [s.accounts[platform].id], scheduled_at: hours(5).toISOString() });
    const r = await createPostRoute(new Request("https://postador.test/api/v1/posts", { method: "POST", headers, body }), extra);
    return { status: r.status, body: await r.json() };
  };
  assert.equal((await send("BLUESKY")).status, 201);
  const out = await send("THREADS");
  assert.deepEqual([out.status, out.body.error.code], [422, "limit_reached"]);
  assert.equal(await db.apiPost.count({ where: { workspaceId: s.workspace.id } }), 1, "recusado não gasta o mês");
  await db.apiPost.createMany({ data: Array.from({ length: 19 }, () => ({ workspaceId: s.workspace.id, apiKeyId, requestHash: "x" })) });
  assert.equal((await send("BLUESKY")).body.error.code, "monthly_limit");
});
