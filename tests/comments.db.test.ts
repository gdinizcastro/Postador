// Comentários: permissões por chave, primeiro comentário automático e moderação. APIs das redes mockadas.
// Precisa de PostgreSQL e Redis.
import assert from "node:assert/strict";
import { after, afterEach, test } from "node:test";
import { actOnComment, commentTargets, loadComments, needsReply, retryFirstComment, sendFirstComments } from "@/lib/comments";
import { commentPlatforms } from "@/lib/comments/config";
import { commentsClient } from "@/lib/comments/networks";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { createPost, PostError, updatePostCaption } from "@/lib/posts";
import { closeQueue } from "@/lib/queue";
import { metaScopes } from "@/lib/social/meta";
import { getProvider } from "@/lib/social/providers";
import type { ConnectedAccount, MetaFormat } from "@/lib/social/types";
import { youtubeAuthUrl } from "@/lib/social/youtube";
import type { Platform } from "@/generated/prisma/enums";
import { processPost } from "@/worker/process-post";
import { apiError, cleanup, happyRoutes, mockFetch, restoreFetch, seedMedia, seedWorkspace } from "./helpers";

const FLAGS = ["COMMENTS_META", "COMMENTS_THREADS", "COMMENTS_YOUTUBE", "COMMENTS_BLUESKY", "ADMIN_EMAILS"] as const;
const set = (f: (typeof FLAGS)[number], v: string) => { (env as Record<string, unknown>)[f] = v; };
afterEach(() => { restoreFetch(); FLAGS.forEach((f) => set(f, "")); });
after(async () => { await cleanup(); await closeQueue(); await db.$disconnect(); });

const META: Platform[] = ["FACEBOOK", "INSTAGRAM"];
const G = "graph\\.facebook\\.com\\/v[\\d.]+\\/";
const target = (postId: string, platform: Platform) =>
  db.postTarget.findFirstOrThrow({ where: { postId, socialAccount: { platform } } });

async function seedPost(opts: { text?: string; platforms?: Platform[]; formats?: Partial<Record<"FACEBOOK" | "INSTAGRAM", MetaFormat>> } = {}) {
  const s = await seedWorkspace({ platforms: opts.platforms ?? META });
  const media = await seedMedia(s.workspace.id);
  const post = await createPost(s.workspace.id, {
    companyId: s.company.id, createdById: s.user.id, caption: "Promoção", mediaId: media.id, scheduledAt: new Date(Date.now() + 3600_000),
    accountIds: Object.values(s.accounts).map((a) => a.id), formats: opts.formats,
    firstComment: { text: opts.text ?? "Link na bio", platforms: META } });
  return { ...s, post };
}

test("desligado: ninguém vê a função e a conexão não pede permissão nova", () => {
  assert.deepEqual(commentPlatforms("dona@postador.site"), []);
  const all = [getProvider("meta")!.start("s"), getProvider("threads")!.start("s"), getProvider("youtube")!.start("s")].join(" ");
  assert.doesNotMatch(all, /comments|manage_engagement|user_content|replies|force-ssl/);
});

test("modo admin: só o administrador vê e só ele recebe o pedido das permissões", () => {
  set("ADMIN_EMAILS", "dona@postador.site"); set("COMMENTS_META", "admin");
  assert.deepEqual(commentPlatforms("cliente@loja.com"), []);
  assert.deepEqual(commentPlatforms("dona@postador.site"), ["FACEBOOK", "INSTAGRAM"]);
  assert.ok(metaScopes(true).includes("instagram_manage_comments"));
  assert.match(youtubeAuthUrl("s", true), /force-ssl/);
  set("COMMENTS_META", "true");
  assert.deepEqual(commentPlatforms("cliente@loja.com"), ["FACEBOOK", "INSTAGRAM"]);
});

test("publica e comenta em cada rede; Story e rede sem a função ficam sem comentário", async () => {
  set("COMMENTS_META", "true");
  const { post } = await seedPost({ platforms: ["FACEBOOK", "INSTAGRAM", "X"], formats: { INSTAGRAM: "STORY" } });
  assert.equal((await target(post.id, "INSTAGRAM")).firstComment, null);
  assert.equal((await target(post.id, "X")).firstComment, null);
  let body = "";
  const calls = mockFetch([[new RegExp(`${G}facebook-1_99/comments`), (_u, i) => { body = String(i?.body); return { id: "c1" }; }], ...happyRoutes()]);
  await processPost(post.id, { lastAttempt: true });
  assert.equal((await target(post.id, "FACEBOOK")).firstCommentStatus, "PUBLISHED");
  assert.equal(new URLSearchParams(body).get("message"), "Link na bio");
  await sendFirstComments();
  assert.equal(calls.filter((c) => /\/comments/.test(c.url)).length, 1, "não comenta de novo");
});

test("comentário que falha não muda o post: tenta de novo depois e, sem permissão, avisa", async () => {
  set("COMMENTS_META", "true");
  const { post, company } = await seedPost();
  mockFetch([
    [new RegExp(`${G}facebook-1_99/comments`), () => apiError("Service temporarily unavailable", 500)],
    [new RegExp(`${G}igmedia1/comments`), () => apiError("(#10) Application does not have permission for this action", 403)],
    ...happyRoutes()]);
  await processPost(post.id, { lastAttempt: true });
  assert.equal((await db.post.findUniqueOrThrow({ where: { id: post.id } })).status, "DONE");
  const [fb, ig] = [await target(post.id, "FACEBOOK"), await target(post.id, "INSTAGRAM")];
  assert.equal(fb.firstCommentStatus, "PENDING");
  assert.ok(fb.firstCommentNextAt! > new Date());
  assert.equal(ig.firstCommentStatus, "FAILED");
  assert.match(ig.firstCommentError!, /Reconecte a conta do Instagram/);

  // Dois workers ao mesmo tempo: só um comenta.
  const calls = mockFetch([[new RegExp(`${G}(facebook-1_99|igmedia1)/comments`), () => ({ id: "c1" })]]);
  const later = new Date(Date.now() + 2 * 60_000);
  await Promise.all([sendFirstComments({ postId: post.id, now: later }), sendFirstComments({ postId: post.id, now: later })]);
  assert.equal(calls.length, 1);
  assert.equal((await target(post.id, "FACEBOOK")).firstCommentStatus, "PUBLISHED");

  await assert.rejects(retryFirstComment({ id: "outra" }, ig.id), /Não há comentário/);
  await retryFirstComment({ id: company.id }, ig.id);
  await sendFirstComments({ postId: post.id });
  assert.equal((await target(post.id, "INSTAGRAM")).firstCommentStatus, "PUBLISHED");
});

test("desiste depois das novas tentativas; função desligada no meio do caminho não comenta", async () => {
  set("COMMENTS_META", "true");
  const { post } = await seedPost({ platforms: ["FACEBOOK"] });
  mockFetch([[/\/comments/, () => apiError("instável", 500)], ...happyRoutes()]);
  await processPost(post.id, { lastAttempt: true });
  for (let h = 2; h < 12; h += 2) await sendFirstComments({ postId: post.id, now: new Date(Date.now() + h * 3600_000) });
  const t = await target(post.id, "FACEBOOK");
  assert.equal(t.firstCommentStatus, "FAILED");
  assert.equal(t.firstCommentAttempts, 5);

  const other = await seedPost({ platforms: ["FACEBOOK"] });
  set("COMMENTS_META", "");
  const calls = mockFetch(happyRoutes());
  await processPost(other.post.id, { lastAttempt: true });
  assert.ok(!calls.some((c) => /comments/.test(c.url)));
  assert.match((await target(other.post.id, "FACEBOOK")).firstCommentError!, /não estão liberados/);
});

test("limite por rede e edição do comentário antes de sair", async () => {
  await assert.rejects(seedPost({ text: "a".repeat(2201) }), (e: Error) => e instanceof PostError && /Instagram|INSTAGRAM/.test(e.message));
  const { post, workspace } = await seedPost();
  await updatePostCaption(workspace.id, post.id, "Nova", { text: "Outro", platforms: META });
  assert.equal((await target(post.id, "FACEBOOK")).firstComment, "Outro");
  await updatePostCaption(workspace.id, post.id, "Nova 2");
  assert.equal((await target(post.id, "FACEBOOK")).firstComment, "Outro", "sem o campo, fica como está");
  await updatePostCaption(workspace.id, post.id, "Nova 2", { text: "", platforms: META });
  assert.equal((await target(post.id, "FACEBOOK")).firstComment, null);
});

// ---------- tela ----------

async function publishedOn(platform: Platform, externalPostId: string) {
  const s = await seedWorkspace({ platforms: [platform] });
  const media = await seedMedia(s.workspace.id);
  await db.post.create({ data: { companyId: s.company.id, createdById: s.user.id, caption: "Oi", mediaId: media.id, scheduledAt: new Date(), status: "DONE",
    targets: { create: { socialAccountId: s.accounts[platform].id, status: "PUBLISHED", externalPostId, publishedAt: new Date() } } } });
  const [t] = await commentTargets(s.company.id, [platform]);
  return { ...s, t };
}
const fbComments = () => ({ data: [
  { id: "c1", message: "Tem azul?", created_time: "2026-12-26T10:00:00+0000", from: { id: "9", name: "Ana" } },
  { id: "c2", message: "Lindo", created_time: "2026-12-26T09:00:00+0000", from: { id: "8", name: "Bia" },
    comments: { data: [{ id: "c3", message: "Obrigada!", created_time: "2026-12-26T09:10:00+0000", from: { id: "facebook-1", name: "Loja" } }] } },
] });

test("Facebook: lê, responde, oculta e exclui; separa o que falta responder", async () => {
  const s = await publishedOn("FACEBOOK", "facebook-1_99");
  const calls = mockFetch([
    [/facebook-1_99\/comments/, fbComments], [/\/c1\/comments/, () => ({ id: "n" })], [/\/c1/, () => ({ success: true })],
  ]);
  const { comments, error } = await loadComments(s.t);
  assert.equal(error, null);
  assert.deepEqual(comments.map((c) => [c.author, needsReply(c)]), [["Ana", true], ["Bia", false]]);
  assert.equal(comments[1].replies[0].mine, true);

  const scope = { id: s.company.id };
  await actOnComment(scope, META, { targetId: s.t.id, commentId: "c1", kind: "reply", text: "Tem sim" });
  await actOnComment(scope, META, { targetId: s.t.id, commentId: "c1", kind: "hide" });
  await actOnComment(scope, META, { targetId: s.t.id, commentId: "c1", kind: "delete" });
  assert.deepEqual(calls.filter((c) => /\/c1/.test(c.url)).map((c) => c.method), ["POST", "POST", "DELETE"]);
});

test("segurança: id que não é comentário do post, outra empresa e rede não liberada são recusados", async () => {
  const s = await publishedOn("FACEBOOK", "facebook-1_99");
  const calls = mockFetch([[/facebook-1_99\/comments/, fbComments]]);
  await assert.rejects(actOnComment({ id: s.company.id }, META, { targetId: s.t.id, commentId: "facebook-1_99", kind: "delete" }), /Comentário não encontrado/);
  await assert.rejects(actOnComment({ id: "outra" }, META, { targetId: s.t.id, commentId: "c1", kind: "delete" }), /Publicação não encontrada/);
  await assert.rejects(actOnComment({ id: s.company.id }, [], { targetId: s.t.id, commentId: "c1", kind: "delete" }), /Publicação não encontrada/);
  assert.ok(calls.every((c) => c.method === "GET"));
});

test("token recusado marca a conta para reconectar e aparece como aviso", async () => {
  const s = await publishedOn("INSTAGRAM", "igmedia1");
  mockFetch([[/igmedia1\/comments/, () => apiError("Error validating access token: Session has expired", 401)]]);
  assert.match((await loadComments(s.t)).error!, /Reconecte a conta/);
  assert.equal((await db.socialAccount.findUniqueOrThrow({ where: { id: s.accounts.INSTAGRAM.id } })).needsReconnect, true);
});

// ---------- formato de cada rede ----------

const acc = (platform: Platform, externalId: string): ConnectedAccount =>
  ({ id: "a", platform, externalId, name: "@loja", accessToken: "t", refreshToken: null, expiresAt: null, serviceUrl: "https://pds.test" });

test("Instagram: reconhece a própria conta e responde em /replies", async () => {
  const calls = mockFetch([
    [/\/m1\/comments/, () => ({ data: [{ id: "i1", text: "Oi", username: "ana", timestamp: "2026-12-26T10:00:00+0000",
      replies: { data: [{ id: "i2", text: "Olá", username: "loja", timestamp: "2026-12-26T10:01:00+0000" }] } }] })],
    [/\/i1\/replies/, () => ({ id: "x" })]]);
  const client = commentsClient("INSTAGRAM")!, a = acc("INSTAGRAM", "ig");
  const [c] = await client.list(a, "m1");
  assert.deepEqual([c.author, c.mine, c.replies[0].mine, c.replies[0].canHide], ["@ana", false, true, false]);
  await client.reply(a, "m1", c, "Oi!");
  assert.match(calls.at(-1)!.url, /i1\/replies$/);
});

test("Threads: agrupa a conversa no primeiro comentário e publica resposta em duas etapas", async () => {
  const bodies: string[] = [];
  mockFetch([
    [/p1\/conversation/, () => ({ data: [
      { id: "r3", text: "de novo", username: "ana", timestamp: "2026-12-26T10:02:00+0000", replied_to: { id: "r2" } },
      { id: "r2", text: "resp", username: "loja", timestamp: "2026-12-26T10:01:00+0000", is_reply_owned_by_me: true, replied_to: { id: "r1" } },
      { id: "r1", text: "oi", username: "ana", timestamp: "2026-12-26T10:00:00+0000", hide_status: "NOT_HUSHED", replied_to: { id: "p1" } }] })],
    [/th\/threads_publish/, (_u, i) => { bodies.push(String(i?.body)); return { id: "ok" }; }],
    [/th\/threads$/, (_u, i) => { bodies.push(String(i?.body)); return { id: "box" }; }],
    [/\/box\?/, () => ({ status: "FINISHED" })]]);
  const client = commentsClient("THREADS")!, a = acc("THREADS", "th");
  const list = await client.list(a, "p1");
  assert.equal(list.length, 1);
  assert.deepEqual(list[0].replies.map((r) => r.id), ["r3", "r2"]);
  await client.reply(a, "p1", list[0], "oi");
  assert.match(bodies[0], /reply_to_id=r1/);
  assert.match(bodies[1], /creation_id=box/);
});

test("YouTube: junta os segurados para análise; excluir de outra pessoa rejeita, o próprio apaga", async () => {
  const thread = (id: string, ch: string) => ({ snippet: { topLevelComment: { id, snippet: { textDisplay: "x", authorDisplayName: "A", authorChannelId: { value: ch }, publishedAt: "2026-12-26T10:00:00Z" } } } });
  const calls = mockFetch([
    [/commentThreads.*heldForReview/, () => ({ items: [thread("y2", "outro")] })], [/commentThreads/, () => ({ items: [thread("y1", "canal")] })],
    [/\/comments/, () => new Response(null, { status: 204 })]]);
  const client = commentsClient("YOUTUBE")!, a = acc("YOUTUBE", "canal");
  const list = await client.list(a, "v1");
  assert.deepEqual(list.map((c) => [c.id, c.hidden, c.mine]), [["y1", false, true], ["y2", true, false]]);
  await client.remove!(a, list[0]);
  await client.remove!(a, list[1]);
  assert.equal(calls.at(-2)!.method, "DELETE");
  assert.match(calls.at(-1)!.url, /moderationStatus=rejected/);
});

test("Bluesky: responde ligando ao post e ao comentário", async () => {
  const uri = "at://did:plc:eu/app.bsky.feed.post/p";
  const node = (id: string, did: string, replies: unknown[] = []) => ({ post: { uri: `at://${did}/app.bsky.feed.post/${id}`, cid: `cid-${id}`, author: { did, handle: `${id}.bsky` }, record: { text: id, createdAt: "2026-12-26T10:00:00Z" }, indexedAt: "2026-12-26T10:00:00Z" }, replies });
  let sent: { record: { reply: unknown } } | undefined;
  mockFetch([
    [/getPostThread/, () => ({ thread: { replies: [node("b1", "did:plc:ana", [node("b2", "did:plc:eu", [node("b3", "did:plc:ana")])])] } })],
    [/getRecord/, () => ({ cid: "cid-p" })],
    [/createRecord/, (_u, i) => { sent = JSON.parse(String(i?.body)); return { uri: "x" }; }]]);
  const client = commentsClient("BLUESKY")!, a = acc("BLUESKY", "did:plc:eu");
  const [c] = await client.list(a, uri);
  assert.deepEqual(c.replies.map((r) => [r.mine, r.canDelete]), [[true, true], [false, false]]);
  await client.reply(a, uri, c, "Oi");
  assert.deepEqual(sent!.record.reply, { root: { uri, cid: "cid-p" }, parent: { uri: c.id, cid: "cid-b1" } });
});
