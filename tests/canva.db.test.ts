// Canva: rascunho, abertura do editor, renovação do token e volta com a imagem (API do Canva mockada).
// Precisa de PostgreSQL.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { after, afterEach, before, test } from "node:test";
import { exportJWK, generateKeyPair, SignJWT, createLocalJWKSet, type JWK } from "jose";
import sharp from "sharp";
import {
  CanvaError, canvaAccessToken, cleanupCanvaDesigns, createCanvaDraft, disconnectCanva, finishCanvaReturn, openCanvaDesign,
  isCanvaReturnFromApp, setCanvaKeysForTests, verifyCanvaReturn,
} from "@/lib/canva";
import { canvaBlockReason } from "@/lib/canva-access";
import { consumeCanvaAppState, createCanvaAppState, isAppOAuthState, readCanvaAppState } from "@/lib/canva-oauth";
import { fitCanvaSize } from "@/lib/canva-shared";
import { decrypt, encrypt } from "@/lib/crypto";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { TIERS, TRIALS } from "@/lib/plans";
import { cleanup, mockFetch, restoreFetch, seedMedia, seedWorkspace } from "./helpers";

let privateKey: CryptoKey;
let jpeg: Buffer;
before(async () => {
  Object.assign(env, { CANVA_CLIENT_ID: "OC-teste", CANVA_CLIENT_SECRET: "segredo" });
  const pair = await generateKeyPair("RS256");
  privateKey = pair.privateKey;
  const jwk: JWK = { ...(await exportJWK(pair.publicKey)), kid: "k1", alg: "RS256" };
  setCanvaKeysForTests(createLocalJWKSet({ keys: [jwk] }));
  jpeg = await sharp({ create: { width: 10, height: 10, channels: 3, background: "#ff0000" } }).jpeg().toBuffer();
});
afterEach(restoreFetch);
after(async () => {
  setCanvaKeysForTests(null);
  await cleanup();
  await db.$disconnect();
});

const proAi = async () => {
  const s = await seedWorkspace({ plan: "PRO" });
  await db.workspace.update({ where: { id: s.workspace.id }, data: { tier: "PRO_AI" } });
  return s;
};
const connect = (userId: string, expiresAt = new Date(Date.now() + 3_600_000)) =>
  db.canvaConnection.create({
    data: { userId, canvaUserId: "cu1", canvaTeamId: "ct1", accessToken: encrypt("acesso"), refreshToken: encrypt("renova"), expiresAt },
  });
async function photo(workspaceId: string, width: number, height: number) {
  const m = await seedMedia(workspaceId);
  fs.writeFileSync(path.resolve(env.UPLOAD_DIR, m.fileName),
    await sharp({ create: { width, height, channels: 3, background: "#0a6cf0" } }).jpeg().toBuffer());
  return m;
}
const returnJwt = (correlationState: string, claims: Record<string, unknown> = {}, aud = "OC-teste") =>
  new SignJWT({ type: "rti", design_id: "D1", correlation_state: correlationState, team_id: "ct1", ...claims })
    .setProtectedHeader({ alg: "RS256", kid: "k1" }).setSubject("cu1").setAudience(aud).setExpirationTime("1d")
    .sign(privateKey);

test("planos: Canva só no Pro + IA e no Agência (e nos testes deles)", () => {
  assert.equal(TIERS.PRO.canva, false);
  assert.equal(TIERS.PRO_AI.canva, true);
  assert.equal(TIERS.AGENCY.canva, true);
  assert.equal(TRIALS.PRO_AI.canva, true);
  assert.match(canvaBlockReason({ plan: "PRO", tier: "PRO" }) ?? "", /Pro \+ IA/);
  assert.equal(canvaBlockReason({ plan: "PRO", tier: "AGENCY" }), null);
});

test("tamanho: respeita os limites do Canva mantendo a proporção", () => {
  assert.deepEqual(fitCanvaSize(1080, 1350), { width: 1080, height: 1350 });
  assert.deepEqual(fitCanvaSize(12000, 9000), { width: 5773, height: 4330 });
  assert.deepEqual(fitCanvaSize(16000, 2000), { width: 8000, height: 1000 });
  assert.deepEqual(fitCanvaSize(20, 30), { width: 40, height: 40 });
});

test("rascunho: usa o tamanho da foto; sem foto, o formato escolhido; vídeo não vale", async () => {
  const { user, workspace, company } = await proAi();
  const m = await photo(workspace.id, 1200, 1500);
  const d = await createCanvaDraft({ workspaceId: workspace.id, userId: user.id, companyId: company.id, caption: "Oi", sourceMediaId: m.id });
  assert.deepEqual([d.width, d.height, d.caption, d.companyId], [1200, 1500, "Oi", company.id]);
  assert.ok(d.correlationState.length <= 50);

  const blank = await createCanvaDraft({ workspaceId: workspace.id, userId: user.id, format: "story" });
  assert.deepEqual([blank.width, blank.height, blank.sourceMediaId], [1080, 1920, null]);

  const video = await seedMedia(workspace.id, "VIDEO");
  await assert.rejects(createCanvaDraft({ workspaceId: workspace.id, userId: user.id, sourceMediaId: video.id }), CanvaError);
  // Mídia de outra conta não serve.
  const other = await proAi();
  await assert.rejects(createCanvaDraft({ workspaceId: other.workspace.id, userId: other.user.id, sourceMediaId: m.id }), /não encontrada/);
});

test("abrir: sem Canva conectado pede a conexão; conectado envia a foto, cria o design e devolve o editor", async () => {
  const { user, workspace } = await proAi();
  const m = await photo(workspace.id, 800, 1000);
  const d = await createCanvaDraft({ workspaceId: workspace.id, userId: user.id, sourceMediaId: m.id });
  assert.equal(await openCanvaDesign(d.id, user.id), null);

  await connect(user.id);
  let polls = 0;
  let uploadMeta = "";
  let designBody: Record<string, unknown> = {};
  const calls = mockFetch([
    [/\/asset-uploads$/, (_u, init) => {
      uploadMeta = String((init?.headers as Record<string, string>)["Asset-Upload-Metadata"]);
      return { job: { id: "J1", status: "in_progress" } };
    }],
    [/\/asset-uploads\/J1$/, () => ({ job: { id: "J1", status: ++polls < 2 ? "in_progress" : "success", asset: { id: "A1" } } })],
    [/\/designs$/, (_u, init) => {
      designBody = JSON.parse(String(init?.body));
      return { design: { id: "D1", urls: { edit_url: "https://www.canva.com/api/design/tok/edit", view_url: "x" } } };
    }],
  ]);
  const url = await openCanvaDesign(d.id, user.id);
  assert.equal(url, `https://www.canva.com/api/design/tok/edit?correlation_state=${d.correlationState}`);
  assert.ok(JSON.parse(uploadMeta).name_base64);
  assert.deepEqual(designBody.design_type, { type: "custom", width: 800, height: 1000 });
  assert.equal(designBody.asset_id, "A1");
  assert.ok(calls.every((c) => c.url.startsWith("https://api.canva.com/rest/v1/")));
  assert.equal((await db.canvaDesign.findUniqueOrThrow({ where: { id: d.id } })).designId, "D1");

  // Reabrir: mesmo design, sem enviar a foto de novo.
  const again = mockFetch([[/\/designs\/D1$/, () => ({ design: { id: "D1", urls: { edit_url: "https://www.canva.com/api/design/tok2/edit" } } })]]);
  const reopened = await createCanvaDraft({ workspaceId: workspace.id, userId: user.id, caption: "Nova", reopenId: d.id });
  assert.equal(reopened.id, d.id);
  assert.equal(reopened.caption, "Nova");
  assert.match(await openCanvaDesign(d.id, user.id) ?? "", /tok2\/edit\?correlation_state=/);
  assert.equal(again.length, 1);
});

test("token: renova perto de vencer e grava o novo par (o refresh token do Canva só vale uma vez)", async () => {
  const { user } = await proAi();
  await connect(user.id, new Date(Date.now() + 30_000));
  let body = "";
  mockFetch([[/\/oauth\/token$/, (_u, init) => { body = String(init?.body); return { access_token: "novo", refresh_token: "renova2", expires_in: 14400 }; }]]);
  assert.equal(await canvaAccessToken(user.id), "novo");
  assert.match(body, /grant_type=refresh_token/);
  assert.match(body, /refresh_token=renova(&|$)/);
  const c = await db.canvaConnection.findUniqueOrThrow({ where: { userId: user.id } });
  assert.equal(decrypt(c.refreshToken), "renova2");
  assert.ok(c.expiresAt > new Date(Date.now() + 3_600_000));

  // Acesso revogado no Canva: a conexão some e a pessoa conecta de novo.
  await db.canvaConnection.update({ where: { userId: user.id }, data: { expiresAt: new Date() } });
  mockFetch([[/\/oauth\/token$/, () => new Response(JSON.stringify({ error: "invalid_grant" }), { status: 400 })]]);
  assert.equal(await canvaAccessToken(user.id), null);
  assert.equal(await db.canvaConnection.count({ where: { userId: user.id } }), 0);
});

test("volta: confere o JWT, exporta em JPEG e guarda a imagem no rascunho", async () => {
  const { user, workspace } = await proAi();
  await connect(user.id);
  const d = await createCanvaDraft({ workspaceId: workspace.id, userId: user.id, format: "quadrado" });
  await db.canvaDesign.update({ where: { id: d.id }, data: { designId: "D1" } });

  let exportBody: Record<string, unknown> = {};
  mockFetch([
    [/\/exports$/, (_u, init) => { exportBody = JSON.parse(String(init?.body)); return { job: { id: "E1", status: "in_progress" } }; }],
    [/\/exports\/E1$/, () => ({ job: { id: "E1", status: "success", urls: ["https://export-download.canva.com/x.jpg"] } })],
    [/export-download\.canva\.com/, () => new Response(new Uint8Array(jpeg), { status: 200 })],
  ]);
  const done = await finishCanvaReturn(await returnJwt(d.correlationState), user.id, 10 * 1024 * 1024);
  assert.deepEqual(exportBody, { design_id: "D1", format: { type: "jpg", quality: 95, pages: [1] } });
  const media = await db.media.findUniqueOrThrow({ where: { id: done.resultMediaId! } });
  assert.equal(media.mime, "image/jpeg");
  assert.equal(media.workspaceId, workspace.id);
  assert.equal(media.size, jpeg.length);
});

test("volta: recusa JWT falso, de outro app ou de outra pessoa", async () => {
  const { user, workspace } = await proAi();
  await connect(user.id);
  const d = await createCanvaDraft({ workspaceId: workspace.id, userId: user.id });
  const intruder = await proAi();
  await connect(intruder.user.id);

  await assert.rejects(finishCanvaReturn(await returnJwt(d.correlationState), intruder.user.id, 1e7), /outra pessoa/);
  await assert.rejects(finishCanvaReturn(await returnJwt(d.correlationState, {}, "OC-outro"), user.id, 1e7), /não é válido/);
  await assert.rejects(finishCanvaReturn(await returnJwt(d.correlationState, { type: "outro" }), user.id, 1e7), /não é válido/);
  const { privateKey: otherKey } = await generateKeyPair("RS256");
  const forged = await new SignJWT({ type: "rti", correlation_state: d.correlationState })
    .setProtectedHeader({ alg: "RS256", kid: "k1" }).setAudience("OC-teste").setExpirationTime("1d").sign(otherKey);
  await assert.rejects(finishCanvaReturn(forged, user.id, 1e7), /não é válido/);
});

test("desconectar revoga no Canva e apaga os tokens; rascunhos velhos são limpos", async () => {
  const { user, workspace } = await proAi();
  await connect(user.id);
  const calls = mockFetch([[/\/oauth\/revoke$/, () => ({})]]);
  await disconnectCanva(user.id);
  assert.equal(calls.length, 1);
  assert.equal(await db.canvaConnection.count({ where: { userId: user.id } }), 0);

  const old = await createCanvaDraft({ workspaceId: workspace.id, userId: user.id });
  await db.$executeRaw`UPDATE "CanvaDesign" SET "updatedAt" = now() - interval '31 days' WHERE id = ${old.id}`;
  assert.ok(await cleanupCanvaDesigns() >= 1);
  assert.equal(await db.canvaDesign.count({ where: { id: old.id } }), 0);
});

test("app de celular: o link do editor leva a marca do app e a volta é reconhecida e aceita", async () => {
  const { user, workspace } = await proAi();
  await connect(user.id);
  const d = await createCanvaDraft({ workspaceId: workspace.id, userId: user.id, format: "feed" });
  mockFetch([[/\/designs$/, () => ({ design: { id: "D1", urls: { edit_url: "https://www.canva.com/api/design/tok/edit" } } })]]);
  const state = new URL((await openCanvaDesign(d.id, user.id, true))!).searchParams.get("correlation_state")!;
  assert.equal(state, `${d.correlationState}.app`);
  assert.ok(state.length <= 50);

  const jwt = await returnJwt(state);
  assert.equal(isCanvaReturnFromApp(jwt), true);
  assert.equal((await verifyCanvaReturn(jwt)).correlationState, d.correlationState);
  assert.equal(isCanvaReturnFromApp(await returnJwt(d.correlationState)), false);
  assert.equal(isCanvaReturnFromApp("lixo"), false);
});

test("app de celular: o estado da conexão fica no banco, preso à pessoa, e vale uma vez", async () => {
  const state = await createCanvaAppState({ userId: "u1", verifier: "v", back: "/app/conta", draftId: "d1" });
  assert.ok(isAppOAuthState(state));
  assert.ok(!isAppOAuthState("abc") && !isAppOAuthState(null));
  assert.deepEqual(await readCanvaAppState(state), { userId: "u1", verifier: "v", back: "/app/conta", draftId: "d1" });
  assert.equal(await consumeCanvaAppState(state), true);
  assert.equal(await consumeCanvaAppState(state), false);
  assert.equal(await readCanvaAppState(state), null);
});
