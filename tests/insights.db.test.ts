// Insights com banco: publicação guarda o id do post, coleta grava métricas e a tela soma tudo.
// Precisa de PostgreSQL (DATABASE_URL, com `prisma migrate deploy`).
import assert from "node:assert/strict";
import { after, afterEach, test } from "node:test";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { collectAccount, collectAllInsights, refreshCompanyInsights, todayBR } from "@/lib/insights/collect";
import { RECONNECT_FOR_FULL } from "@/lib/insights/networks";
import { insightsReport } from "@/lib/insights/report";
import { processPost } from "@/worker/process-post";
import { apiError, cleanup, happyRoutes, mockFetch, restoreFetch, seedMedia, seedWorkspace } from "./helpers";

afterEach(() => { restoreFetch(); (env as Record<string, unknown>).INSIGHTS_META_FULL = undefined; });
after(async () => { await cleanup(); await db.$disconnect(); });

async function publishedPost(platforms: ("FACEBOOK" | "INSTAGRAM")[] = ["INSTAGRAM"]) {
  const s = await seedWorkspace({ platforms });
  const media = await seedMedia(s.workspace.id);
  const post = await db.post.create({ data: {
    companyId: s.company.id, createdById: s.user.id, caption: "Promoção", mediaId: media.id, scheduledAt: new Date(), status: "SCHEDULED",
    targets: { create: Object.values(s.accounts).map((a) => ({ socialAccountId: a.id })) } } });
  mockFetch(happyRoutes());
  await processPost(post.id, { lastAttempt: true });
  restoreFetch();
  return { ...s, post };
}

test("publicar guarda o id do post na rede", async () => {
  const { post } = await publishedPost(["FACEBOOK", "INSTAGRAM"]);
  const targets = await db.postTarget.findMany({ where: { postId: post.id }, include: { socialAccount: true } });
  const byNet = Object.fromEntries(targets.map((t) => [t.socialAccount.platform, t.externalPostId]));
  assert.deepEqual(byNet, { FACEBOOK: "facebook-1_99", INSTAGRAM: "igmedia1" });
});

test("coleta grava seguidores do dia e métricas do post; a tela soma", async () => {
  const s = await publishedPost();
  mockFetch([
    [/instagram-1\?/, () => ({ followers_count: 1200 })],
    [/igmedia1\?/, () => ({ like_count: 30, comments_count: 5 })],
  ]);
  const r = await collectAccount(s.accounts.INSTAGRAM.id);
  assert.equal(r.posts, 1);
  const snap = await db.accountMetric.findUnique({ where: { socialAccountId_date: { socialAccountId: s.accounts.INSTAGRAM.id, date: todayBR() } } });
  assert.equal(snap?.followers, 1200);
  const acc = await db.socialAccount.findUniqueOrThrow({ where: { id: s.accounts.INSTAGRAM.id } });
  assert.ok(acc.insightsAt);
  assert.equal(acc.insightsError, null);

  // Ontem tinha 1.150: a tela mostra +50 no período.
  await db.accountMetric.create({ data: { socialAccountId: acc.id, date: new Date(todayBR().getTime() - 86_400_000), followers: 1150 } });
  const rep = await insightsReport(s.company.id, 7);
  assert.equal(rep.followers, 1200);
  assert.equal(rep.followersDelta, 50);
  assert.equal(rep.interactions, 35);
  assert.equal(rep.published, 1);
  assert.equal(rep.topPosts[0].metrics?.likes, 30);
  assert.equal(rep.accounts[0].coverage, "basic");
});

test("permissão completa ligada sem a conta ter concedido: salva o básico e pede reconexão", async () => {
  (env as Record<string, unknown>).INSIGHTS_META_FULL = "true";
  const s = await publishedPost();
  mockFetch([
    [/instagram-1\/insights/, () => apiError("(#10) Application does not have permission for this action", 403)],
    [/instagram-1\?/, () => ({ followers_count: 800 })],
    [/igmedia1\/insights/, () => apiError("(#10) Application does not have permission", 403)],
    [/igmedia1\?/, () => ({ like_count: 4, comments_count: 1 })],
  ]);
  await collectAccount(s.accounts.INSTAGRAM.id);
  const acc = await db.socialAccount.findUniqueOrThrow({ where: { id: s.accounts.INSTAGRAM.id } });
  assert.equal(acc.insightsError, RECONNECT_FOR_FULL);
  const snap = await db.accountMetric.findFirst({ where: { socialAccountId: acc.id } });
  assert.equal(snap?.followers, 800);
  const target = await db.postTarget.findFirstOrThrow({ where: { socialAccountId: acc.id }, include: { metrics: true } });
  assert.equal(target.metrics?.likes, 4);
});

test("erro da rede fica registrado na conta e não para a coleta das outras", async () => {
  const a = await publishedPost();
  const b = await publishedPost();
  mockFetch([
    [new RegExp(`access_token=token-INSTAGRAM`), () => apiError("Token expirado", 401)],
  ]);
  // Os dois usam o mesmo token falso: os dois falham, mas o laço segue até o fim.
  const done = await collectAllInsights();
  assert.equal(typeof done, "number");
  for (const s of [a, b]) {
    const acc = await db.socialAccount.findUniqueOrThrow({ where: { id: s.accounts.INSTAGRAM.id } });
    assert.match(acc.insightsError ?? "", /Token expirado/);
  }
});

test("Atualizar agora: no máximo uma vez a cada 15 minutos por empresa", async () => {
  const s = await publishedPost();
  mockFetch([[/instagram-1\?/, () => ({ followers_count: 10 })], [/igmedia1\?/, () => ({ like_count: 1, comments_count: 0 })]]);
  assert.deepEqual(await refreshCompanyInsights(s.company.id), { skipped: false, done: 1 });
  assert.equal((await refreshCompanyInsights(s.company.id)).skipped, true);
});

test("token que não vale mais: conta marcada para reconectar e fora da coleta automática", async () => {
  const s = await publishedPost();
  mockFetch([[/instagram-1\?/, () => apiError("Error validating access token: Session has expired", 401)]]);
  await assert.rejects(collectAccount(s.accounts.INSTAGRAM.id));
  const acc = await db.socialAccount.findUniqueOrThrow({ where: { id: s.accounts.INSTAGRAM.id } });
  assert.equal(acc.needsReconnect, true);
  assert.match(acc.insightsError ?? "", /Reconecte a conta/);
});
