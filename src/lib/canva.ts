// Integração com o Canva (Canva Connect API): botão "Editar no Canva" na nova publicação.
//
// Como funciona:
// 1. A pessoa conecta a conta dela do Canva (OAuth com PKCE). Os tokens ficam criptografados em CanvaConnection.
// 2. Ao clicar em "Editar no Canva", criamos um CanvaDesign (o rascunho: empresa, legenda, foto) e, no Canva,
//    um design do tamanho da foto com a foto dentro (ou em branco, num formato escolhido).
// 3. A pessoa edita no Canva e clica em voltar. O Canva manda para /api/canva/retorno com um JWT assinado
//    que traz o design e o correlation_state (que diz qual CanvaDesign era).
// 4. Exportamos o design em JPEG (serve para todas as redes, inclusive Instagram), salvamos como mídia e
//    abrimos a nova publicação com a imagem e a legenda de antes.
//
// Documentação: https://www.canva.dev/docs/connect/ (autenticação, assets, designs, exports e
// "Return navigation"). No app do Canva: redirect URL /api/canva/callback e return URL /api/canva/retorno.
import crypto from "node:crypto";
import { createRemoteJWKSet, decodeJwt, jwtVerify, type JWTVerifyGetKey } from "jose";
import sharp from "sharp";
import { CANVA_FORMATS, fitCanvaSize, type CanvaFormat } from "./canva-shared";
import { decrypt, encrypt } from "./crypto";
import { db } from "./db";
import { BASE_URL, env } from "./env";
import { saveUpload } from "./media";
import { readFile } from "./storage";
import { form, jfetch, sleep } from "./social/http";

const API = "https://api.canva.com/rest/v1";
// Cada escopo precisa estar ligado também nas configurações do app no Canva (Scopes).
export const CANVA_SCOPES = [
  "asset:read", "asset:write", "design:content:read", "design:content:write", "design:meta:read", "profile:read",
].join(" ");

export const canvaConfigured = () => !!(env.CANVA_CLIENT_ID && env.CANVA_CLIENT_SECRET);
export const canvaRedirectUri = () => `${BASE_URL}/api/canva/callback`;

// Erro com mensagem para mostrar na tela.
export class CanvaError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CanvaError";
  }
}

const basic = () => "Basic " + Buffer.from(`${env.CANVA_CLIENT_ID}:${env.CANVA_CLIENT_SECRET}`).toString("base64");

// ---------- Conexão (OAuth 2.0 com PKCE) ----------

export const newCanvaVerifier = () => crypto.randomBytes(48).toString("base64url");

export function canvaAuthUrl(state: string, verifier: string) {
  const challenge = crypto.createHash("sha256").update(verifier).digest("base64url");
  return `https://www.canva.com/api/oauth/authorize?${form({
    response_type: "code", client_id: env.CANVA_CLIENT_ID!, redirect_uri: canvaRedirectUri(), scope: CANVA_SCOPES,
    state, code_challenge: challenge, code_challenge_method: "S256",
  })}`;
}

type Tokens = { accessToken: string; refreshToken: string; expiresAt: Date };

async function tokenRequest(params: Record<string, string>): Promise<Tokens> {
  const t = await jfetch(`${API}/oauth/token`, {
    method: "POST",
    headers: { Authorization: basic(), "Content-Type": "application/x-www-form-urlencoded" },
    body: form(params),
  });
  return {
    accessToken: t.access_token,
    refreshToken: t.refresh_token,
    expiresAt: new Date(Date.now() + Number(t.expires_in ?? 14_400) * 1000),
  };
}

// Troca o código do OAuth pelos tokens e guarda a conexão da pessoa (uma conta do Canva por pessoa).
export async function connectCanva(userId: string, code: string, verifier: string) {
  const t = await tokenRequest({ grant_type: "authorization_code", code, code_verifier: verifier, redirect_uri: canvaRedirectUri() });
  const me = await jfetch(`${API}/users/me`, { headers: { Authorization: `Bearer ${t.accessToken}` } });
  const data = {
    canvaUserId: String(me.team_user?.user_id ?? ""),
    canvaTeamId: String(me.team_user?.team_id ?? ""),
    accessToken: encrypt(t.accessToken),
    refreshToken: encrypt(t.refreshToken),
    expiresAt: t.expiresAt,
  };
  await db.canvaConnection.upsert({ where: { userId }, create: { userId, ...data }, update: data });
}

// Token de acesso válido, renovando quando falta pouco para vencer. O refresh token do Canva só vale
// uma vez: o novo par é gravado na hora. Se a renovação falhar (acesso revogado no Canva), a conexão
// é apagada e a pessoa conecta de novo.
export async function canvaAccessToken(userId: string): Promise<string | null> {
  const c = await db.canvaConnection.findUnique({ where: { userId } });
  if (!c) return null;
  if (c.expiresAt.getTime() - Date.now() > 120_000) return decrypt(c.accessToken);
  try {
    const t = await tokenRequest({ grant_type: "refresh_token", refresh_token: decrypt(c.refreshToken) });
    await db.canvaConnection.update({
      where: { userId },
      data: { accessToken: encrypt(t.accessToken), refreshToken: encrypt(t.refreshToken), expiresAt: t.expiresAt },
    });
    return t.accessToken;
  } catch (e) {
    console.warn("[canva] falha ao renovar o token; a pessoa precisa conectar de novo:", (e as Error).message);
    await db.canvaConnection.deleteMany({ where: { userId } });
    return null;
  }
}

export const isCanvaConnected = async (userId: string) => (await db.canvaConnection.count({ where: { userId } })) > 0;

// Desconecta: revoga o acesso no Canva (melhor esforço) e apaga os tokens.
export async function disconnectCanva(userId: string) {
  const c = await db.canvaConnection.findUnique({ where: { userId } });
  if (!c) return;
  try {
    await jfetch(`${API}/oauth/revoke`, {
      method: "POST",
      headers: { Authorization: basic(), "Content-Type": "application/x-www-form-urlencoded" },
      body: form({ token: decrypt(c.refreshToken) }),
    });
  } catch (e) {
    console.warn("[canva] falha ao revogar o token:", (e as Error).message);
  }
  await db.canvaConnection.deleteMany({ where: { userId } });
}

// ---------- Chamadas à API ----------

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const api = <T = any>(token: string, path: string, init: RequestInit = {}) =>
  jfetch<T>(`${API}${path}`, { ...init, headers: { Authorization: `Bearer ${token}`, ...(init.headers as Record<string, string>) } });

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Job = { id: string; status: "in_progress" | "success" | "failed"; error?: { code?: string; message?: string }; [k: string]: any };

// Uploads e exportações são tarefas: consulta até terminar (cerca de 1 minuto no máximo).
async function waitJob(first: Job, poll: () => Promise<{ job: Job }>, what: string): Promise<Job> {
  let job = first;
  for (let i = 0; i < 60 && job.status === "in_progress"; i++) {
    await sleep(1000);
    job = (await poll()).job;
  }
  if (job.status === "success") return job;
  if (job.status === "failed") throw new CanvaError(`${what}: ${job.error?.message || job.error?.code || "o Canva recusou"}.`);
  throw new CanvaError(`${what}: o Canva demorou demais. Tente de novo.`);
}

async function uploadAsset(token: string, bytes: Buffer, name: string) {
  const meta = JSON.stringify({ name_base64: Buffer.from(name.slice(0, 50)).toString("base64") });
  const r = await api<{ job: Job }>(token, "/asset-uploads", {
    method: "POST",
    headers: { "Content-Type": "application/octet-stream", "Asset-Upload-Metadata": meta },
    body: new Uint8Array(bytes),
  });
  const job = await waitJob(r.job, () => api(token, `/asset-uploads/${r.job.id}`), "Envio da foto ao Canva");
  return job.asset.id as string;
}

// Marca no correlation_state de quem abriu o editor pelo app de celular: na volta, o site sabe que deve
// devolver a pessoa ao app, sem depender de cookie (editar pode levar mais que a validade dele).
const FROM_APP = ".app";

// O retorno do Canva é de quem saiu do app de celular? Só lê a marca; a assinatura é conferida
// depois, em finishCanvaReturn.
export function isCanvaReturnFromApp(jwt: string) {
  try {
    const s = decodeJwt(jwt).correlation_state;
    return typeof s === "string" && s.endsWith(FROM_APP);
  } catch {
    return false;
  }
}

// Link do editor com o correlation_state (volta no JWT do retorno). O link do Canva é temporário.
function editLink(editUrl: string, correlationState: string, fromApp: boolean) {
  const u = new URL(editUrl);
  u.searchParams.set("correlation_state", correlationState + (fromApp ? FROM_APP : ""));
  return u.toString();
}

async function readBytes(fileName: string) {
  const f = await readFile(fileName);
  if (!f) throw new CanvaError("A foto não está mais disponível. Escolha o arquivo de novo.");
  return Buffer.from(await new Response(f.body).arrayBuffer());
}

// ---------- Edição ----------

export type CanvaDraftInput = {
  workspaceId: string; userId: string; companyId?: string | null; caption?: string | null;
  sourceMediaId?: string | null; format?: CanvaFormat;
  // Reabrir o mesmo design (a foto que está no post já veio do Canva): mantém as camadas editáveis.
  reopenId?: string | null;
};

// Guarda o rascunho (empresa, legenda, foto) antes de ir para o Canva.
export async function createCanvaDraft(input: CanvaDraftInput) {
  const draft = { companyId: input.companyId ?? null, caption: input.caption ?? null };
  if (input.reopenId) {
    const prev = await db.canvaDesign.findFirst({ where: { id: input.reopenId, userId: input.userId, workspaceId: input.workspaceId } });
    if (prev) return db.canvaDesign.update({ where: { id: prev.id }, data: draft });
  }
  let size: { width: number; height: number } = CANVA_FORMATS[input.format ?? "feed"];
  if (input.sourceMediaId) {
    const media = await db.media.findFirst({ where: { id: input.sourceMediaId, workspaceId: input.workspaceId, expiredAt: null } });
    if (!media) throw new CanvaError("Foto não encontrada. Escolha o arquivo de novo.");
    if (media.kind !== "IMAGE") throw new CanvaError("O Canva só abre fotos por aqui. Para vídeo, escolha um formato e crie no Canva.");
    const meta = await sharp(await readBytes(media.fileName)).metadata();
    if (!meta.width || !meta.height) throw new CanvaError("Não foi possível ler o tamanho da foto.");
    // Fotos de celular podem vir deitadas com a orientação no EXIF: o Canva mostra já girada.
    const rotated = (meta.orientation ?? 1) >= 5;
    size = fitCanvaSize(rotated ? meta.height : meta.width, rotated ? meta.width : meta.height);
  }
  return db.canvaDesign.create({
    data: {
      workspaceId: input.workspaceId, userId: input.userId, ...draft, sourceMediaId: input.sourceMediaId ?? null,
      width: size.width, height: size.height, correlationState: crypto.randomBytes(18).toString("base64url"),
    },
  });
}

// Cria (ou reabre) o design no Canva e devolve o link do editor.
// null = a pessoa ainda não conectou o Canva (ou a conexão caiu): mande para /api/canva/conectar.
export async function openCanvaDesign(draftId: string, userId: string, fromApp = false): Promise<string | null> {
  const d = await db.canvaDesign.findFirst({ where: { id: draftId, userId } });
  if (!d) throw new CanvaError("Esta edição no Canva não foi encontrada. Comece de novo.");
  const token = await canvaAccessToken(userId);
  if (!token) return null;

  if (d.designId) {
    try {
      const r = await api(token, `/designs/${encodeURIComponent(d.designId)}`);
      return editLink(r.design.urls.edit_url, d.correlationState, fromApp);
    } catch (e) {
      // Design apagado no Canva ou de outra conta: cria um novo a partir da última imagem que voltou.
      console.warn("[canva] não deu para reabrir o design; criando outro:", (e as Error).message);
    }
  }

  const sourceId = d.designId ? d.resultMediaId ?? d.sourceMediaId : d.sourceMediaId;
  let assetId: string | undefined;
  if (sourceId) {
    const media = await db.media.findFirst({ where: { id: sourceId, workspaceId: d.workspaceId, expiredAt: null } });
    if (!media) throw new CanvaError("A foto não está mais disponível. Escolha o arquivo de novo.");
    assetId = await uploadAsset(token, await readBytes(media.fileName), `Postador ${media.fileName}`);
  }
  const title = `Postador ${new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}`;
  const r = await api(token, "/designs", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ design_type: { type: "custom", width: d.width, height: d.height }, ...(assetId ? { asset_id: assetId } : {}), title }),
  });
  await db.canvaDesign.update({ where: { id: d.id }, data: { designId: r.design.id } });
  return editLink(r.design.urls.edit_url, d.correlationState, fromApp);
}

// ---------- Volta do Canva ----------

let remoteKeys: JWTVerifyGetKey | null = null;
let keysForTests: JWTVerifyGetKey | null = null;
export const setCanvaKeysForTests = (k: JWTVerifyGetKey | null) => { keysForTests = k; };
const canvaKeys = () => keysForTests ?? (remoteKeys ??= createRemoteJWKSet(new URL(`${API}/connect/keys`)));

// Confere a assinatura do JWT do retorno com as chaves públicas do Canva.
export async function verifyCanvaReturn(jwt: string) {
  try {
    const { payload } = await jwtVerify(jwt, canvaKeys(), { audience: env.CANVA_CLIENT_ID });
    if (payload.type !== "rti" || typeof payload.correlation_state !== "string") throw new Error("JWT sem os dados do retorno");
    return {
      canvaUserId: String(payload.sub ?? ""),
      designId: String(payload.design_id ?? ""),
      correlationState: payload.correlation_state.endsWith(FROM_APP)
        ? payload.correlation_state.slice(0, -FROM_APP.length) : payload.correlation_state,
    };
  } catch (e) {
    console.warn("[canva] retorno inválido:", (e as Error).message);
    throw new CanvaError("O link de volta do Canva não é válido ou expirou. Abra o Canva de novo pelo Postador.");
  }
}

// Exporta o design em JPEG, guarda como mídia da conta e devolve o rascunho atualizado.
export async function finishCanvaReturn(jwt: string, userId: string, maxBytes: number) {
  const ret = await verifyCanvaReturn(jwt);
  const d = await db.canvaDesign.findUnique({ where: { correlationState: ret.correlationState } });
  if (!d || d.userId !== userId) throw new CanvaError("Esta edição do Canva foi começada por outra pessoa ou em outra conta do Postador.");
  const conn = await db.canvaConnection.findUnique({ where: { userId } });
  if (conn?.canvaUserId && ret.canvaUserId && conn.canvaUserId !== ret.canvaUserId)
    throw new CanvaError("Você voltou de outra conta do Canva. Entre no Canva com a conta conectada ao Postador.");
  const token = await canvaAccessToken(userId);
  if (!token) throw new CanvaError("A conexão com o Canva expirou. Clique em Editar no Canva para conectar de novo.");

  const designId = d.designId ?? ret.designId;
  const r = await api<{ job: Job }>(token, "/exports", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    // Só a 1ª página: um post leva uma imagem.
    body: JSON.stringify({ design_id: designId, format: { type: "jpg", quality: 95, pages: [1] } }),
  });
  const job = await waitJob(r.job, () => api(token, `/exports/${r.job.id}`), "Exportação do Canva");
  const url = job.urls?.[0];
  if (!url) throw new CanvaError("O Canva não devolveu a imagem. Tente de novo.");
  const file = await fetch(url, { signal: AbortSignal.timeout(60_000) });
  if (!file.ok || !file.body) throw new CanvaError("Não foi possível baixar a imagem do Canva. Tente de novo.");
  const media = await saveUpload({ workspaceId: d.workspaceId, mime: "image/jpeg", body: file.body, maxBytes });
  return db.canvaDesign.update({ where: { id: d.id }, data: { designId, resultMediaId: media.id } });
}

// De hora em hora (worker): o link do editor vale 30 dias; rascunhos mais velhos não servem mais.
export async function cleanupCanvaDesigns(now = new Date()) {
  const r = await db.canvaDesign.deleteMany({ where: { updatedAt: { lt: new Date(now.getTime() - 30 * 86_400_000) } } });
  return r.count;
}
