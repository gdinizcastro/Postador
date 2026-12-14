// Publicação em cada rede com as APIs mockadas: confere as chamadas e o link devolvido.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, test } from "node:test";
import { publishFacebook, publishInstagram } from "@/lib/social/meta";
import { publishTikTok, tiktokChunkPlan, tiktokCreatorInfo, tiktokRevoke } from "@/lib/social/tiktok";
import { env } from "@/lib/env";
import { publishX } from "@/lib/social/x";
import type { ConnectedAccount, MediaFile } from "@/lib/social/types";
import { apiError, happyRoutes, mockFetch, restoreFetch } from "./helpers";

afterEach(restoreFetch);

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "pub-"));
function media(kind: "image" | "video", mime = kind === "image" ? "image/jpeg" : "video/mp4"): MediaFile {
  const name = kind === "image" ? "a.jpg" : "a.mp4";
  fs.writeFileSync(path.join(tmp, name), Buffer.alloc(2048, 1));
  return { path: path.join(tmp, name), name, mime, kind, url: `https://postador.test/media/${name}` };
}
const acc = (platform: ConnectedAccount["platform"]): ConnectedAccount => ({
  id: "a1", platform, externalId: `${platform.toLowerCase()}-1`, accessToken: "tok", refreshToken: null, expiresAt: null,
});

test("Facebook: foto vai para /photos da Página e devolve link do post", async () => {
  const calls = mockFetch(happyRoutes());
  const r = await publishFacebook(acc("FACEBOOK"), media("image"), "Olá");
  assert.equal(r.url, "https://www.facebook.com/facebook-1_99");
  assert.equal(calls.length, 1);
  assert.equal(calls[0].method, "POST");
});

test("Facebook: vídeo vai para graph-video e devolve link do vídeo", async () => {
  const calls = mockFetch([[/graph-video\.facebook\.com\/v[\d.]+\/facebook-1\/videos/, () => ({ id: "v9" })]]);
  const r = await publishFacebook(acc("FACEBOOK"), media("video"), "Olá");
  assert.equal(r.url, "https://www.facebook.com/facebook-1/videos/v9");
  assert.match(calls[0].url, /graph-video/);
});

test("Instagram: cria container, espera FINISHED, publica e busca o permalink", async () => {
  let polls = 0;
  const calls = mockFetch([
    [/container1\?/, () => ({ status_code: ++polls < 3 ? "IN_PROGRESS" : "FINISHED" })],
    ...happyRoutes(),
  ]);
  const r = await publishInstagram(acc("INSTAGRAM"), media("image"), "Olá");
  assert.equal(r.url, "https://www.instagram.com/p/ABC/");
  assert.equal(polls, 3);
  assert.deepEqual(calls.map((c) => c.url.replace(/\?.*/, "").split("/").slice(-2).join("/")),
    ["instagram-1/media", "v23.0/container1", "v23.0/container1", "v23.0/container1", "instagram-1/media_publish", "v23.0/igmedia1"]);
});

test("Instagram: publica mesmo se o permalink falhar", async () => {
  mockFetch([[/igmedia1\?/, () => apiError("sem permissão")], ...happyRoutes()]);
  const r = await publishInstagram(acc("INSTAGRAM"), media("image"), "Olá");
  assert.equal(r.url, undefined);
  assert.match(r.message, /igmedia1/);
});

test("Instagram: recusa PNG e mídia recusada vira erro com motivo", async () => {
  mockFetch(happyRoutes());
  await assert.rejects(publishInstagram(acc("INSTAGRAM"), media("image", "image/png"), "x"), /JPEG/);
  mockFetch([[/container1\?/, () => ({ status_code: "ERROR", status: "formato inválido" })], ...happyRoutes()]);
  await assert.rejects(publishInstagram(acc("INSTAGRAM"), media("image"), "x"), /formato inválido/);
});

test("TikTok: foto por URL, espera PUBLISH_COMPLETE; falha traz o motivo", async () => {
  mockFetch(happyRoutes());
  assert.equal((await publishTikTok(acc("TIKTOK"), media("image"), "Olá")).message, "Publicado no TikTok");
  mockFetch([[/status\/fetch/, () => ({ data: { status: "FAILED", fail_reason: "spam_risk" }, error: { code: "ok" } })], ...happyRoutes()]);
  await assert.rejects(publishTikTok(acc("TIKTOK"), media("image"), "Olá"), /spam_risk/);
});

test("TikTok: vídeo é enviado em blocos para a upload_url", async () => {
  const calls = mockFetch([
    [/video\/init/, () => ({ data: { publish_id: "p2", upload_url: "https://upload.tiktok.test/u" }, error: { code: "ok" } })],
    [/upload\.tiktok\.test/, () => new Response("", { status: 201 })],
    ...happyRoutes(),
  ]);
  await publishTikTok(acc("TIKTOK"), media("video"), "Olá");
  assert.equal(calls.filter((c) => c.url.includes("upload.tiktok.test")).length, 1);
});

test("X: sobe a imagem, cria o post e devolve o link", async () => {
  const calls = mockFetch(happyRoutes());
  const r = await publishX(acc("X"), media("image"), "Olá");
  assert.equal(r.url, "https://x.com/i/web/status/tw1");
  assert.equal(calls.length, 2);
});

test("X: erro da API vira mensagem legível", async () => {
  mockFetch([[/tweets/, () => new Response(JSON.stringify({ detail: "You are not permitted" }), { status: 403 })], ...happyRoutes()]);
  await assert.rejects(publishX(acc("X"), media("image"), "Olá"), /not permitted/);
});

test("TikTok: plano de blocos respeita os limites (5–64 MB por bloco)", () => {
  const MB = 1024 * 1024;
  assert.deepEqual(tiktokChunkPlan(3 * MB), { chunk: 3 * MB, total: 1 });
  assert.deepEqual(tiktokChunkPlan(7 * MB), { chunk: 7 * MB, total: 1 }); // antes: bloco de 10 MB > vídeo (inválido)
  assert.deepEqual(tiktokChunkPlan(64 * MB), { chunk: 64 * MB, total: 1 });
  const big = tiktokChunkPlan(95 * MB);
  assert.equal(big.chunk, 10 * MB);
  assert.equal(big.total, 9);
  assert.ok(95 * MB - (big.total - 1) * big.chunk <= 128 * MB);
});

test("TikTok: envia privacidade, interações e divulgação comercial escolhidas (nada ligado por padrão)", async () => {
  let body: Record<string, Record<string, unknown>> = {};
  mockFetch([
    [/video\/init/, (_u, init) => { body = JSON.parse(String(init?.body)); return { data: { publish_id: "p3", upload_url: "https://upload.tiktok.test/u" }, error: { code: "ok" } }; }],
    [/upload\.tiktok\.test/, () => new Response("", { status: 201 })],
    ...happyRoutes(),
  ]);
  await publishTikTok(acc("TIKTOK"), media("video"), "Olá", "SELF_ONLY");
  assert.deepEqual(
    [body.post_info.privacy_level, body.post_info.disable_comment, body.post_info.disable_duet, body.post_info.disable_stitch, body.post_info.brand_organic_toggle, body.post_info.brand_content_toggle],
    ["SELF_ONLY", true, true, true, false, false]);
  await publishTikTok(acc("TIKTOK"), media("video"), "Olá", "PUBLIC_TO_EVERYONE", { allowComment: true, allowDuet: true, brandOrganic: true });
  assert.deepEqual(
    [body.post_info.privacy_level, body.post_info.disable_comment, body.post_info.disable_duet, body.post_info.disable_stitch, body.post_info.brand_organic_toggle],
    ["PUBLIC_TO_EVERYONE", false, false, true, true]);
});

test("TikTok: creator_info vira dados da conta para a tela", async () => {
  mockFetch([[/creator_info/, () => ({ data: { creator_nickname: "Loja", creator_username: "loja", creator_avatar_url: "https://a/x.jpg",
    privacy_level_options: ["SELF_ONLY"], comment_disabled: true, duet_disabled: false, stitch_disabled: false, max_video_post_duration_sec: 600 }, error: { code: "ok" } })]]);
  const info = await tiktokCreatorInfo(acc("TIKTOK"));
  assert.equal(info.nickname, "Loja");
  assert.deepEqual(info.privacyOptions, ["SELF_ONLY"]);
  assert.equal(info.commentDisabled, true);
  assert.equal(info.maxVideoSec, 600);
});

test("TikTok: desconectar revoga a autorização (para o consentimento aparecer de novo)", async () => {
  const calls = mockFetch([[/oauth\/revoke/, () => ({})]]);
  const old = [env.TIKTOK_CLIENT_KEY, env.TIKTOK_CLIENT_SECRET];
  Object.assign(env, { TIKTOK_CLIENT_KEY: "k", TIKTOK_CLIENT_SECRET: "s" });
  try {
    await tiktokRevoke("tok");
  } finally {
    Object.assign(env, { TIKTOK_CLIENT_KEY: old[0], TIKTOK_CLIENT_SECRET: old[1] });
  }
  assert.equal(calls.length, 1);
  assert.match(calls[0].url, /open\.tiktokapis\.com\/v2\/oauth\/revoke/);
});
