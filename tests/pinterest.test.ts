// Pinterest com a API mockada (nada sai para a internet).
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, test } from "node:test";
import { env } from "@/lib/env";
import {
  firstLink, pinterestAuthUrl, pinterestCallback, pinterestRefresh, pinterestTitleAndDescription, publishPinterest,
} from "@/lib/social/pinterest";
import { canConnect, getProvider } from "@/lib/social/providers";
import type { ConnectedAccount, MediaFile } from "@/lib/social/types";
import { mockFetch, restoreFetch } from "./helpers";

afterEach(() => {
  restoreFetch();
  env.PINTEREST_SANDBOX = undefined;
});
Object.assign(env, { PINTEREST_APP_ID: "pid", PINTEREST_APP_SECRET: "psec" });

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "pin-"));
function media(kind: "image" | "video"): MediaFile {
  const name = kind === "image" ? "a.jpg" : "a.mp4";
  fs.writeFileSync(path.join(tmp, name), Buffer.alloc(2048, 1));
  return { path: path.join(tmp, name), name, mime: kind === "image" ? "image/jpeg" : "video/mp4", kind, url: `https://postador.test/media/${name}` };
}
const acc = (extra: Partial<ConnectedAccount> = {}): ConnectedAccount => ({
  id: "a1", platform: "PINTEREST", externalId: "u1", accessToken: "tok", refreshToken: "ref", expiresAt: null, destinationId: "b1", ...extra,
});
const bodyOf = (init?: RequestInit) => JSON.parse(String(init?.body));

test("Pinterest: OAuth pede os escopos de pins e pastas", () => {
  const url = new URL(pinterestAuthUrl("st"));
  assert.equal(url.origin + url.pathname, "https://www.pinterest.com/oauth/");
  assert.equal(url.searchParams.get("redirect_uri"), "https://postador.test/api/connect/pinterest/callback");
  assert.match(url.searchParams.get("scope")!, /pins:write/);
  assert.match(url.searchParams.get("scope")!, /boards:read/);
});

test("Pinterest: callback usa o Sandbox por padrão, autentica com Basic e escolhe a primeira pasta pública", async () => {
  let tokenAuth = "";
  const calls = mockFetch([
    [/api-sandbox\.pinterest\.com\/v5\/oauth\/token/, (_u, init) => {
      tokenAuth = String((init?.headers as Record<string, string>).Authorization);
      return { access_token: "a", refresh_token: "r", expires_in: 2592000 };
    }],
    [/\/v5\/user_account/, () => ({ id: "u1", username: "loja", account_type: "BUSINESS", business_name: "Loja" })],
    [/\/v5\/boards\?.*bookmark=p2/, () => ({ items: [{ id: "b3", name: "Receitas", privacy: "PUBLIC" }] })],
    [/\/v5\/boards\?/, () => ({ items: [{ id: "b1", name: "Rascunhos", privacy: "SECRET" }, { id: "b2", name: "Produtos", privacy: "PUBLIC" }], bookmark: "p2" })],
  ]);
  const [a] = await pinterestCallback("code");
  assert.equal(tokenAuth, `Basic ${Buffer.from("pid:psec").toString("base64")}`);
  assert.deepEqual([a.platform, a.externalId, a.name, a.subtitle, a.destinationId, a.destinationName, a.refreshToken],
    ["PINTEREST", "u1", "Loja", "@loja", "b2", "Produtos", "r"]);
  assert.ok(calls.every((c) => c.url.includes("api-sandbox.pinterest.com")));
});

test("Pinterest: sem pasta, cria a pasta Postador; conta pessoal é recusada", async () => {
  let created: Record<string, string> = {};
  mockFetch([
    [/oauth\/token/, () => ({ access_token: "a", refresh_token: "r" })],
    [/\/v5\/user_account/, () => ({ id: "u1", username: "loja", account_type: "BUSINESS" })],
    [/\/v5\/boards\?/, () => ({ items: [] })],
    [/\/v5\/boards$/, (_u, init) => { created = bodyOf(init); return { id: "b9", name: "Postador" }; }],
  ]);
  const [a] = await pinterestCallback("code");
  assert.equal(created.name, "Postador");
  assert.equal(a.destinationId, "b9");

  mockFetch([
    [/oauth\/token/, () => ({ access_token: "a", refresh_token: "r" })],
    [/\/v5\/user_account/, () => ({ id: "u1", username: "loja", account_type: "PINNER" })],
  ]);
  await assert.rejects(pinterestCallback("code"), /precisa ser Business/);
});

test("Pinterest: com PINTEREST_SANDBOX=false usa a API de produção; renovação troca o refresh token", async () => {
  env.PINTEREST_SANDBOX = "false";
  const calls = mockFetch([[/api\.pinterest\.com\/v5\/oauth\/token/, () => ({ access_token: "a2", refresh_token: "r2", expires_in: 100 })]]);
  const t = await pinterestRefresh("r1");
  assert.equal(calls[0].url, "https://api.pinterest.com/v5/oauth/token");
  assert.deepEqual([t.accessToken, t.refreshToken], ["a2", "r2"]);
});

test("Pinterest: título vem da primeira linha e o primeiro link vira o destino do pin", () => {
  const { title, description } = pinterestTitleAndDescription("\nBolo de cenoura\nReceita em https://loja.com/bolo.");
  assert.equal(title, "Bolo de cenoura");
  assert.equal(description, "Bolo de cenoura\nReceita em https://loja.com/bolo.");
  assert.equal([...pinterestTitleAndDescription("a".repeat(150)).title].length, 100);
  assert.equal(firstLink("veja https://loja.com/bolo."), "https://loja.com/bolo");
  assert.equal(firstLink("sem link"), undefined);
});

test("Pinterest: foto vira pin por URL na pasta escolhida", async () => {
  let pin: Record<string, unknown> = {};
  mockFetch([[/\/v5\/pins$/, (_u, init) => { pin = bodyOf(init); return { id: "p1" }; }]]);
  const r = await publishPinterest(acc(), media("image"), "Bolo\nhttps://loja.com/bolo");
  assert.deepEqual(pin.media_source, { source_type: "image_url", url: "https://postador.test/media/a.jpg" });
  assert.equal(pin.board_id, "b1");
  assert.equal(pin.title, "Bolo");
  assert.equal(pin.link, "https://loja.com/bolo");
  assert.match(r.message, /Sandbox/);
  assert.equal(r.url, undefined);
});

test("Pinterest: vídeo em produção sobe pelo /media e espera o processamento", async () => {
  env.PINTEREST_SANDBOX = "false";
  let pin: Record<string, unknown> = {};
  let uploadedKey = "";
  let polls = 0;
  mockFetch([
    [/\/v5\/media$/, () => ({ media_id: "m1", upload_url: "https://pinterest-media-upload.test/", upload_parameters: { key: "k1", policy: "p" } })],
    [/pinterest-media-upload\.test/, async (_u, init) => {
      uploadedKey = String((init?.body as FormData).get("key"));
      return new Response(null, { status: 204 });
    }],
    [/\/v5\/media\/m1/, () => ({ status: ++polls < 2 ? "processing" : "succeeded" })],
    [/\/v5\/pins$/, (_u, init) => { pin = bodyOf(init); return { id: "p2" }; }],
  ]);
  const r = await publishPinterest(acc(), media("video"), "Vídeo");
  assert.equal(uploadedKey, "k1");
  assert.deepEqual(pin.media_source, { source_type: "video_id", media_id: "m1", cover_image_key_frame_time: 1 });
  assert.equal(r.url, "https://www.pinterest.com/pin/p2/");
});

test("Pinterest: Sandbox recusa vídeo, sem pasta pede para escolher e erro de Trial vira dica", async () => {
  await assert.rejects(publishPinterest(acc(), media("video"), "x"), /não aceita vídeo/);
  await assert.rejects(publishPinterest(acc({ destinationId: null }), media("image"), "x"), /Escolha a pasta/);
  env.PINTEREST_SANDBOX = "false";
  mockFetch([[/\/v5\/pins$/, () => new Response(JSON.stringify({ code: 29, message: "You have Trial access." }), { status: 403 })]]);
  await assert.rejects(publishPinterest(acc(), media("image"), "x"), /acesso Trial/);
});

test("Pinterest: no Sandbox só administrador conecta; com o acesso Standard, todos", () => {
  const p = getProvider("pinterest")!;
  const before = env.ADMIN_EMAILS;
  env.ADMIN_EMAILS = "dona@postador.test";
  try {
    assert.equal(canConnect(p, "cliente@x.test"), false);
    assert.equal(canConnect(p, "Dona@postador.test"), true);
    env.PINTEREST_SANDBOX = "false";
    assert.equal(canConnect(p, "cliente@x.test"), true);
    assert.equal(canConnect(getProvider("tiktok")!, "cliente@x.test"), true);
  } finally {
    env.ADMIN_EMAILS = before;
  }
});
