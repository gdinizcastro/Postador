// Insights: leitura das métricas em cada rede (APIs mockadas) e cálculos da tela.
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { graphMetrics, insightsCoverage, insightsReader, NeedsReconnect } from "@/lib/insights/networks";
import { bestTime, followersSeries, summarize, type PostRow } from "@/lib/insights/report";
import { metaScopes } from "@/lib/social/meta";
import { threadsScopes } from "@/lib/social/threads";
import { tiktokScopes } from "@/lib/social/tiktok";
import type { ConnectedAccount } from "@/lib/social/types";
import { env } from "@/lib/env";
import { apiError, mockFetch, restoreFetch } from "./helpers";

// As chaves são lidas de env.* (validado na partida); nos testes ligamos direto no objeto.
const flags = ["INSIGHTS_META_FULL", "INSIGHTS_THREADS", "INSIGHTS_TIKTOK"] as const;
afterEach(restoreFetch);
const setFlag = (f: (typeof flags)[number], on: boolean) => { (env as Record<string, unknown>)[f] = on ? "true" : undefined; };
afterEach(() => flags.forEach((f) => setFlag(f, false)));

const acc = (platform: ConnectedAccount["platform"], externalId = `${platform.toLowerCase()}-1`): ConnectedAccount => ({
  id: "a1", platform, externalId, accessToken: "tok", refreshToken: null, expiresAt: null,
});

test("permissões novas só entram no login quando a chave do .env está ligada", () => {
  assert.ok(!metaScopes().includes("instagram_manage_insights"));
  assert.ok(!threadsScopes().includes("threads_manage_insights"));
  assert.ok(!tiktokScopes().includes("video.list"));
  setFlag("INSIGHTS_META_FULL", true); setFlag("INSIGHTS_THREADS", true); setFlag("INSIGHTS_TIKTOK", true);
  assert.ok(metaScopes().includes("read_insights") && metaScopes().includes("instagram_manage_insights"));
  assert.ok(threadsScopes().includes("threads_manage_insights"));
  assert.deepEqual(tiktokScopes(), ["user.info.basic", "video.publish", "video.list", "user.info.stats"]);
});

test("Threads e TikTok ficam fora até a aprovação; X nunca entra", () => {
  assert.equal(insightsReader("THREADS"), null);
  assert.equal(insightsReader("TIKTOK"), null);
  assert.equal(insightsReader("X"), null);
  assert.equal(insightsCoverage("INSTAGRAM"), "basic");
  setFlag("INSIGHTS_THREADS", true);
  assert.ok(insightsReader("THREADS"));
  assert.equal(insightsCoverage("THREADS"), "full");
});

test("graphMetrics lê total_value e séries (pega o valor mais recente)", () => {
  assert.deepEqual(graphMetrics([
    { name: "views", total_value: { value: 120 } },
    { name: "reach", values: [{ value: 5 }, { value: 9 }] },
  ]), { views: 120, reach: 9 });
});

test("Instagram básico: curtidas, comentários e seguidores sem chamar /insights", async () => {
  const calls = mockFetch([
    [/instagram-1\?/, () => ({ followers_count: 1500 })],
    [/m1\?/, () => ({ like_count: 10, comments_count: 3 })],
  ]);
  const r = insightsReader("INSTAGRAM")!;
  assert.deepEqual(await r.account(acc("INSTAGRAM")), { followers: 1500 });
  const posts = await r.posts(acc("INSTAGRAM"), ["m1"]);
  assert.deepEqual(posts.get("m1"), { likes: 10, comments: 3 });
  assert.ok(calls.every((c) => !c.url.includes("/insights")));
});

test("Instagram completo: soma alcance, visualizações e salvos; sem permissão pede reconexão", async () => {
  setFlag("INSIGHTS_META_FULL", true);
  mockFetch([
    [/m1\/insights/, () => ({ data: [{ name: "views", values: [{ value: 400 }] }, { name: "reach", values: [{ value: 300 }] }, { name: "saved", values: [{ value: 7 }] }, { name: "shares", values: [{ value: 2 }] }] })],
    [/m1\?/, () => ({ like_count: 10, comments_count: 3 })],
    [/instagram-1\/insights/, () => apiError("(#10) Application does not have permission for this action", 403)],
    [/instagram-1\?/, () => ({ followers_count: 1500 })],
  ]);
  const r = insightsReader("INSTAGRAM")!;
  assert.deepEqual((await r.posts(acc("INSTAGRAM"), ["m1"])).get("m1"), { likes: 10, comments: 3, views: 400, reach: 300, saves: 7, shares: 2 });
  await assert.rejects(r.account(acc("INSTAGRAM")), (e) => e instanceof NeedsReconnect && (e.cause as { followers: number }).followers === 1500);
});

test("Facebook: vídeo vira o post da Página antes de buscar as métricas", async () => {
  mockFetch([[/v77\?/, () => ({ post_id: "555" })]]);
  assert.equal(await insightsReader("FACEBOOK")!.resolveId!(acc("FACEBOOK"), "video:v77"), "facebook-1_555");
  assert.equal(await insightsReader("FACEBOOK")!.resolveId!(acc("FACEBOOK"), "facebook-1_9"), "facebook-1_9");
});

test("Facebook: post com reações, comentários e compartilhamentos", async () => {
  mockFetch([[/facebook-1_9\?/, () => ({ reactions: { summary: { total_count: 12 } }, comments: { summary: { total_count: 4 } }, shares: { count: 2 } })]]);
  assert.deepEqual((await insightsReader("FACEBOOK")!.posts(acc("FACEBOOK"), ["facebook-1_9"])).get("facebook-1_9"), { likes: 12, comments: 4, shares: 2 });
});

test("YouTube: estatísticas em lote e inscritos do canal", async () => {
  mockFetch([
    [/\/videos\?/, () => ({ items: [{ id: "y1", statistics: { viewCount: "900", likeCount: "40", commentCount: "5" } }] })],
    [/\/channels\?/, () => ({ items: [{ statistics: { subscriberCount: "321", hiddenSubscriberCount: false } }] })],
  ]);
  const r = insightsReader("YOUTUBE")!;
  assert.deepEqual((await r.posts(acc("YOUTUBE"), ["y1"])).get("y1"), { views: 900, likes: 40, comments: 5 });
  assert.deepEqual(await r.account(acc("YOUTUBE")), { followers: 321 });
});

test("Bluesky: dados públicos de posts e perfil", async () => {
  mockFetch([
    [/getPosts/, () => ({ posts: [{ uri: "at://did:x/app.bsky.feed.post/1", likeCount: 5, replyCount: 1, repostCount: 2, quoteCount: 1 }] })],
    [/getProfile/, () => ({ followersCount: 77 })],
  ]);
  const r = insightsReader("BLUESKY")!;
  assert.deepEqual((await r.posts(acc("BLUESKY", "did:x"), ["at://did:x/app.bsky.feed.post/1"])).get("at://did:x/app.bsky.feed.post/1"), { likes: 5, comments: 1, shares: 3 });
  assert.deepEqual(await r.account(acc("BLUESKY", "did:x")), { followers: 77 });
});

test("Pinterest: impressões, salvos e cliques do Pin", async () => {
  mockFetch([[/pins\/p1\/analytics/, () => ({ all: { summary_metrics: { IMPRESSION: 50, SAVE: 4, PIN_CLICK: 3, OUTBOUND_CLICK: 2, TOTAL_COMMENTS: 0, TOTAL_REACTIONS: 1 } } })]]);
  assert.deepEqual((await insightsReader("PINTEREST")!.posts(acc("PINTEREST"), ["p1"])).get("p1"), { views: 50, saves: 4, clicks: 5, comments: 0, likes: 1 });
});

test("TikTok (com a chave ligada): visualizações por vídeo e seguidores", async () => {
  setFlag("INSIGHTS_TIKTOK", true);
  mockFetch([
    [/video\/query/, () => ({ data: { videos: [{ id: "t1", view_count: 1000, like_count: 50, comment_count: 4, share_count: 3 }] }, error: { code: "ok" } })],
    [/user\/info/, () => ({ data: { user: { follower_count: 88 } }, error: { code: "ok" } })],
  ]);
  const r = insightsReader("TIKTOK")!;
  assert.deepEqual((await r.posts(acc("TIKTOK"), ["t1"])).get("t1"), { views: 1000, likes: 50, comments: 4, shares: 3 });
  assert.deepEqual(await r.account(acc("TIKTOK")), { followers: 88 });
});

test("um post com erro não impede os outros", async () => {
  mockFetch([[/ok1\?/, () => ({ like_count: 1, comments_count: 0 })], [/bad\?/, () => apiError("apagado", 404)]]);
  const posts = await insightsReader("INSTAGRAM")!.posts(acc("INSTAGRAM"), ["bad", "ok1"]);
  assert.deepEqual([...posts.keys()], ["ok1"]);
});

// ---------- cálculos da tela ----------

const day = (iso: string) => new Date(`${iso}T00:00:00Z`);
test("seguidores: soma as contas e repete o último número em dia sem coleta", () => {
  const s = followersSeries([
    { socialAccountId: "a", platform: "INSTAGRAM", date: day("2026-12-01"), followers: 100 },
    { socialAccountId: "a", platform: "INSTAGRAM", date: day("2026-12-03"), followers: 110 },
    { socialAccountId: "b", platform: "FACEBOOK", date: day("2026-12-02"), followers: 50 },
  ], ["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03"]);
  assert.deepEqual(s.map((x) => x.value), [null, 100, 150, 160]);
});

const post = (id: string, iso: string, m: Partial<PostRow["metrics"]> | null, platform: PostRow["platform"] = "INSTAGRAM"): PostRow => ({
  id, platform, accountName: "@loja", caption: id, url: null, publishedAt: new Date(iso),
  metrics: m && { views: null, reach: null, likes: null, comments: null, shares: null, saves: null, clicks: null, ...m },
});

test("resumo: visualizações, interações, engajamento e ranking", () => {
  const posts = [
    post("a", "2026-12-10T15:00:00Z", { views: 1000, likes: 80, comments: 20 }),
    post("b", "2026-12-11T15:00:00Z", { likes: 5 }, "FACEBOOK"), // sem visualizações: fica fora da taxa
    post("c", "2026-12-11T18:00:00Z", null),
  ];
  const r = summarize(posts, [], ["2026-12-10", "2026-12-11"]);
  assert.equal(r.views, 1000);
  assert.equal(r.interactions, 105);
  assert.equal(r.engagementRate, 0.1);
  assert.equal(r.published, 3);
  assert.deepEqual(r.topPosts.map((p) => p.id), ["a", "b", "c"]);
  assert.deepEqual(r.interactionsSeries.map((d) => d.value), [100, 5]);
  assert.equal(r.followersDelta, null);
});

test("melhor horário: precisa de 5 posts e usa o fuso de Brasília", () => {
  const few = [post("a", "2026-12-08T21:00:00Z", { likes: 1 })];
  assert.equal(bestTime(few), null);
  // terça 18h–21h em Brasília (21h UTC) com mais interações
  const many = [
    post("1", "2026-12-08T21:00:00Z", { likes: 50 }), post("2", "2026-12-15T22:00:00Z", { likes: 70 }),
    post("3", "2026-12-09T12:00:00Z", { likes: 5 }), post("4", "2026-12-10T12:00:00Z", { likes: 3 }), post("5", "2026-12-11T12:00:00Z", { likes: 2 }),
  ];
  assert.deepEqual(bestTime(many), { weekday: "terça", from: 18, to: 21, avg: 60, posts: 2 });
});
