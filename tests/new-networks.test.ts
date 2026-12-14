// Bluesky, Threads e YouTube com as APIs mockadas (nada sai para a internet).
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, test } from "node:test";
import sharp from "sharp";
import { blueskyLogin, blueskyRefresh, buildFacets, graphemeLength, normalizeHandle, publishBluesky } from "@/lib/social/bluesky";
import { publishThreads, threadsAuthUrl, threadsCallback } from "@/lib/social/threads";
import { publishYouTube, youtubeAuthUrl, youtubeCallback, youtubeTitleAndDescription } from "@/lib/social/youtube";
import { env } from "@/lib/env";
import type { ConnectedAccount, MediaFile } from "@/lib/social/types";
import { mockFetch, restoreFetch } from "./helpers";

afterEach(restoreFetch);

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "net-"));
function media(kind: "image" | "video", bytes = Buffer.alloc(2048, 1), mime = kind === "image" ? "image/jpeg" : "video/mp4"): MediaFile {
  const name = kind === "image" ? `a${bytes.length}.jpg` : "a.mp4";
  fs.writeFileSync(path.join(tmp, name), bytes);
  return { path: path.join(tmp, name), name, mime, kind, url: `https://postador.test/media/${name}` };
}
const acc = (platform: ConnectedAccount["platform"], extra: Partial<ConnectedAccount> = {}): ConnectedAccount => ({
  id: "a1", platform, externalId: `${platform.toLowerCase()}-1`, accessToken: "tok", refreshToken: "ref", expiresAt: null, ...extra,
});
const jwt = (exp: number) => `x.${Buffer.from(JSON.stringify({ exp })).toString("base64url")}.y`;
const bodyOf = (init?: RequestInit) => JSON.parse(String(init?.body));

// ---------- Bluesky ----------

test("Bluesky: conta caracteres por grafema e limpa o @ do usuário", () => {
  assert.equal(graphemeLength("olá 👍🏽"), 5);
  assert.equal(normalizeHandle(" @loja.bsky.social "), "loja.bsky.social");
  assert.equal(normalizeHandle("https://bsky.app/profile/loja.bsky.social"), "loja.bsky.social");
});

test("Bluesky: links e hashtags viram facets com posição em bytes", () => {
  const text = "Promoção é hoje! #Café https://postador.site.";
  const f = buildFacets(text);
  const slice = (i: { byteStart: number; byteEnd: number }) => Buffer.from(text).subarray(i.byteStart, i.byteEnd).toString();
  const link = f.find((x) => x.features[0].$type.endsWith("#link"))!;
  const tag = f.find((x) => x.features[0].$type.endsWith("#tag"))!;
  assert.equal(slice(link.index), "https://postador.site");
  assert.equal(slice(tag.index), "#Café");
  assert.equal(tag.features[0].tag, "Café");
  assert.equal(buildFacets("#123 sem tag").length, 0);
});

test("Bluesky: login com senha de app descobre o servidor e guarda só os tokens", async () => {
  const exp = Math.floor(Date.now() / 1000) + 7200;
  let loginBody: Record<string, string> = {};
  mockFetch([
    [/resolveHandle/, () => ({ did: "did:plc:abc" })],
    [/plc\.directory\/did:plc:abc/, () => ({ service: [{ id: "#atproto_pds", serviceEndpoint: "https://pds.example.com" }] })],
    [/pds\.example\.com\/xrpc\/com\.atproto\.server\.createSession/, (_u, init) => {
      loginBody = bodyOf(init);
      return { did: "did:plc:abc", handle: "loja.bsky.social", accessJwt: jwt(exp), refreshJwt: "r1" };
    }],
    [/getProfile/, () => ({ displayName: "Loja" })],
  ]);
  const a = await blueskyLogin("@loja.bsky.social", " abcd-efgh-ijkl-mnop ");
  assert.deepEqual(loginBody, { identifier: "loja.bsky.social", password: "abcd-efgh-ijkl-mnop" });
  assert.equal(a.platform, "BLUESKY");
  assert.equal(a.externalId, "did:plc:abc");
  assert.equal(a.serviceUrl, "https://pds.example.com");
  assert.equal(a.name, "Loja (@loja.bsky.social)");
  assert.equal(a.refreshToken, "r1");
  assert.equal(a.expiresAt?.getTime(), exp * 1000);
  assert.ok(!JSON.stringify(a).includes("abcd-efgh"), "a senha de app não pode ser guardada");
});

test("Bluesky: senha errada vira mensagem clara", async () => {
  mockFetch([
    [/resolveHandle/, () => new Response(JSON.stringify({ error: "InvalidRequest", message: "Unable to resolve handle" }), { status: 400 })],
    [/createSession/, () => new Response(JSON.stringify({ error: "AuthenticationRequired", message: "Invalid identifier or password" }), { status: 401 })],
  ]);
  await assert.rejects(blueskyLogin("loja.bsky.social", "x"), /senha de app incorretos/);
});

test("Bluesky: foto sobe como blob e o post traz texto, facets e link", async () => {
  let record: Record<string, unknown> = {};
  const calls = mockFetch([
    [/pds\.example\.com\/xrpc\/com\.atproto\.repo\.uploadBlob/, () => ({ blob: { $type: "blob", ref: { $link: "b1" }, mimeType: "image/jpeg", size: 10 } })],
    [/pds\.example\.com\/xrpc\/com\.atproto\.repo\.createRecord/, (_u, init) => {
      record = bodyOf(init).record;
      return { uri: "at://did:plc:abc/app.bsky.feed.post/3kxyz", cid: "c" };
    }],
  ]);
  const img = await sharp({ create: { width: 40, height: 20, channels: 3, background: "#f60" } }).jpeg().toBuffer();
  const r = await publishBluesky(acc("BLUESKY", { externalId: "did:plc:abc", serviceUrl: "https://pds.example.com" }), media("image", img), "Olá #loja");
  assert.equal(r.url, "https://bsky.app/profile/did:plc:abc/post/3kxyz");
  assert.equal(calls.length, 2);
  assert.equal(record.text, "Olá #loja");
  const embed = record.embed as { $type: string; images: { aspectRatio: unknown }[] };
  assert.equal(embed.$type, "app.bsky.embed.images");
  assert.deepEqual(embed.images[0].aspectRatio, { width: 40, height: 20 });
  assert.equal((record.facets as unknown[]).length, 1);
});

test("Bluesky: foto acima de 1 MB é reduzida antes do envio", async () => {
  let sent = 0;
  mockFetch([
    [/uploadBlob/, (_u, init) => { sent = (init?.body as Uint8Array).length; return { blob: { ref: "b" } }; }],
    [/createRecord/, () => ({ uri: "at://d/app.bsky.feed.post/1" })],
  ]);
  const noise = Buffer.from(Array.from({ length: 1400 * 1400 * 3 }, () => Math.floor(Math.random() * 256)));
  const big = await sharp(noise, { raw: { width: 1400, height: 1400, channels: 3 } }).jpeg({ quality: 100 }).toBuffer();
  assert.ok(big.length > 1_000_000);
  await publishBluesky(acc("BLUESKY"), media("image", big), "Olá");
  assert.ok(sent > 0 && sent <= 1_000_000, `enviado: ${sent} bytes`);
});

test("Bluesky: vídeo passa pelo serviço de vídeo e espera o processamento", async () => {
  let polls = 0;
  let record: Record<string, unknown> = {};
  const calls = mockFetch([
    [/getServiceAuth\?aud=did%3Aweb%3Apds\.example\.com/, () => ({ token: "svc" })],
    [/video\.bsky\.app\/xrpc\/app\.bsky\.video\.uploadVideo\?did=did%3Aplc%3Aabc/, () => ({ jobId: "j1", state: "JOB_STATE_CREATED" })],
    [/getJobStatus\?jobId=j1/, () => ({ jobStatus: ++polls < 2 ? { jobId: "j1", state: "JOB_STATE_ENCODING" } : { jobId: "j1", state: "JOB_STATE_COMPLETED", blob: { ref: "v1" } } })],
    [/createRecord/, (_u, init) => { record = bodyOf(init).record; return { uri: "at://did:plc:abc/app.bsky.feed.post/9" }; }],
  ]);
  await publishBluesky(acc("BLUESKY", { externalId: "did:plc:abc", serviceUrl: "https://pds.example.com" }), media("video"), "Vídeo");
  assert.equal(polls, 2);
  assert.deepEqual(record.embed, { $type: "app.bsky.embed.video", video: { ref: "v1" } });
  assert.ok(calls.some((c) => c.url.includes("uploadVideo")));
});

test("Bluesky: recusa texto acima de 300 caracteres", async () => {
  mockFetch([]);
  await assert.rejects(publishBluesky(acc("BLUESKY"), media("image"), "a".repeat(301)), /300 caracteres/);
});

test("Bluesky: renova a sessão; refresh vencido pede reconexão", async () => {
  const exp = Math.floor(Date.now() / 1000) + 7200;
  mockFetch([[/refreshSession/, () => ({ accessJwt: jwt(exp), refreshJwt: "r2", did: "d", handle: "h" })]]);
  const t = await blueskyRefresh("https://pds.example.com", "r1");
  assert.equal(t.refreshToken, "r2");
  mockFetch([[/refreshSession/, () => new Response(JSON.stringify({ error: "ExpiredToken", message: "Token has expired" }), { status: 400 })]]);
  await assert.rejects(blueskyRefresh("https://pds.example.com", "r1"), /Reconecte/);
});

// ---------- Threads ----------

test("Threads: OAuth troca o código por token longo e lê o usuário", async () => {
  Object.assign(env, { THREADS_APP_ID: "tid", THREADS_APP_SECRET: "tsec" });
  assert.match(threadsAuthUrl("st"), /^https:\/\/threads\.com\/oauth\/authorize\?client_id=tid&.*scope=threads_basic%2Cthreads_content_publish/);
  const calls = mockFetch([
    [/graph\.threads\.com\/oauth\/access_token/, () => ({ access_token: "short", user_id: 77 })],
    [/graph\.threads\.com\/access_token\?grant_type=th_exchange_token/, () => ({ access_token: "long", expires_in: 5184000 })],
    [/graph\.threads\.com\/v1\.0\/me/, () => ({ id: "77", username: "loja" })],
  ]);
  const [a] = await threadsCallback("code");
  assert.equal(calls.length, 3);
  assert.deepEqual([a.platform, a.externalId, a.providerUserId, a.name, a.accessToken], ["THREADS", "77", "77", "@loja", "long"]);
  assert.ok(a.expiresAt!.getTime() > Date.now() + 59 * 24 * 3600 * 1000);
});

test("Threads: cria container, espera FINISHED, publica e busca o permalink", async () => {
  let polls = 0;
  let created = "";
  const calls = mockFetch([
    [/threads-1\/threads$/, (_u, init) => { created = String(init?.body); return { id: "ct1" }; }],
    [/v1\.0\/ct1\?/, () => ({ status: ++polls < 2 ? "IN_PROGRESS" : "FINISHED" })],
    [/threads-1\/threads_publish/, () => ({ id: "th9" })],
    [/v1\.0\/th9\?/, () => ({ permalink: "https://www.threads.com/@loja/post/ABC" })],
  ]);
  const r = await publishThreads(acc("THREADS"), media("image"), "Olá");
  assert.equal(r.url, "https://www.threads.com/@loja/post/ABC");
  assert.match(created, /media_type=IMAGE/);
  assert.match(created, /image_url=https%3A%2F%2Fpostador\.test/);
  assert.equal(calls.length, 5);
});

test("Threads: mídia recusada traz o motivo; texto acima de 500 é recusado", async () => {
  mockFetch([
    [/threads-1\/threads$/, () => ({ id: "ct1" })],
    [/v1\.0\/ct1\?/, () => ({ status: "ERROR", error_message: "formato inválido" })],
  ]);
  await assert.rejects(publishThreads(acc("THREADS"), media("video"), "x"), /formato inválido/);
  await assert.rejects(publishThreads(acc("THREADS"), media("image"), "a".repeat(501)), /500 caracteres/);
});

// ---------- YouTube ----------

test("YouTube: OAuth pede acesso offline e lista o canal", async () => {
  Object.assign(env, { YOUTUBE_CLIENT_ID: "yid", YOUTUBE_CLIENT_SECRET: "ysec" });
  const url = new URL(youtubeAuthUrl("st"));
  assert.equal(url.searchParams.get("access_type"), "offline");
  assert.match(url.searchParams.get("scope")!, /youtube\.upload/);
  mockFetch([
    [/oauth2\.googleapis\.com\/token/, () => ({ access_token: "a", refresh_token: "r", expires_in: 3599 })],
    [/youtube\/v3\/channels/, () => ({ items: [{ id: "UC1", snippet: { title: "Loja TV", customUrl: "@lojatv" } }] })],
  ]);
  const [c] = await youtubeCallback("code");
  assert.deepEqual([c.platform, c.externalId, c.name, c.subtitle, c.refreshToken], ["YOUTUBE", "UC1", "Loja TV", "@lojatv", "r"]);
  mockFetch([
    [/oauth2\.googleapis\.com\/token/, () => ({ access_token: "a", expires_in: 3599 })],
    [/youtube\/v3\/channels/, () => ({ items: [] })],
  ]);
  await assert.rejects(youtubeCallback("code"), /não tem canal/);
});

test("YouTube: título vem da primeira linha (até 100 caracteres, sem < >)", () => {
  assert.deepEqual(youtubeTitleAndDescription("\n  Promo <hoje>\nDetalhes"), { title: "Promo hoje", description: "Promo hoje\nDetalhes" });
  const t = youtubeTitleAndDescription("a".repeat(150)).title;
  assert.equal([...t].length, 100);
  assert.ok(t.endsWith("…"));
});

test("YouTube: envio resumable com título e privacidade pública; devolve o link", async () => {
  let meta: { snippet: { title: string }; status: { privacyStatus: string; selfDeclaredMadeForKids: boolean } } | null = null;
  const calls = mockFetch([
    [/upload\/youtube\/v3\/videos\?uploadType=resumable/, (_u, init) => {
      meta = bodyOf(init);
      return new Response("", { status: 200, headers: { Location: "https://upload.youtube.test/s1" } });
    }],
    [/upload\.youtube\.test\/s1/, () => ({ id: "vid1" })],
  ]);
  const r = await publishYouTube(acc("YOUTUBE"), media("video"), "Meu vídeo\nDescrição");
  assert.equal(r.url, "https://www.youtube.com/watch?v=vid1");
  assert.equal(meta!.snippet.title, "Meu vídeo");
  assert.deepEqual(meta!.status, { privacyStatus: "public", selfDeclaredMadeForKids: false });
  assert.deepEqual(calls.map((c) => c.method), ["POST", "PUT"]);
});

test("YouTube: recusa foto e explica cota esgotada", async () => {
  mockFetch([]);
  await assert.rejects(publishYouTube(acc("YOUTUBE"), media("image"), "x"), /só aceita vídeo/);
  mockFetch([[/uploadType=resumable/, () => new Response(JSON.stringify({ error: { code: 403, message: "quotaExceeded", errors: [{ reason: "quotaExceeded" }] } }), { status: 403 })]]);
  await assert.rejects(publishYouTube(acc("YOUTUBE"), media("video"), "x"), /limite diário/);
});
