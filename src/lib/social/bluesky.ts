// Bluesky (AT Protocol). A API é gratuita e não exige app registrado: o cliente conecta com o
// usuário e uma "senha de app" (Configurações › Privacidade e segurança › Senhas de app).
// Guardamos só os tokens da sessão (accessJwt/refreshJwt), nunca a senha de app.
import fs from "node:fs";
import { jfetch, sleep } from "./http";
import { BLUESKY_MAX_CHARS } from "./limits";
import type { ConnectedAccount, DiscoveredAccount, MediaFile, PublishResult } from "./types";

export const BLUESKY_ENTRYWAY = "https://bsky.social";
const VIDEO_SERVICE = "https://video.bsky.app";
export { BLUESKY_MAX_CHARS };
const IMAGE_MAX_BYTES = 1_000_000; // limite do app.bsky.embed.images

type Session = { did: string; handle: string; accessJwt: string; refreshJwt: string; didDoc?: DidDoc };
type DidDoc = { service?: { id: string; type?: string; serviceEndpoint: string }[] };

const xrpc = (base: string, method: string) => `${base.replace(/\/+$/, "")}/xrpc/${method}`;
const bearer = (t: string) => ({ Authorization: `Bearer ${t}` });

// Conta caracteres como a rede conta (grafemas: um emoji = 1).
export function graphemeLength(text: string) {
  return [...new Intl.Segmenter("pt-BR", { granularity: "grapheme" }).segment(text)].length;
}

export function normalizeHandle(input: string) {
  return input.trim().replace(/^@/, "").replace(/^https?:\/\/bsky\.app\/profile\//, "").replace(/\/+$/, "");
}

function pdsFromDidDoc(doc?: DidDoc): string | null {
  const s = doc?.service?.find((x) => x.id === "#atproto_pds" || x.id.endsWith("#atproto_pds"));
  return s?.serviceEndpoint ? s.serviceEndpoint.replace(/\/+$/, "") : null;
}

// Validade do accessJwt (campo exp do JWT). Sem exp, considera ~1h.
function jwtExpiry(jwt: string): Date {
  try {
    const p = JSON.parse(Buffer.from(jwt.split(".")[1], "base64url").toString("utf8"));
    if (typeof p.exp === "number") return new Date(p.exp * 1000);
  } catch { /* formato inesperado */ }
  return new Date(Date.now() + 60 * 60 * 1000);
}

// Descobre o servidor (PDS) da conta pelo handle; contas de servidores próprios também funcionam.
async function resolvePds(handle: string): Promise<string> {
  if (handle.includes("@")) return BLUESKY_ENTRYWAY; // entrou com e-mail
  try {
    const { did } = await jfetch(`${xrpc(BLUESKY_ENTRYWAY, "com.atproto.identity.resolveHandle")}?handle=${encodeURIComponent(handle)}`);
    const docUrl = did.startsWith("did:web:") ? `https://${did.slice(8)}/.well-known/did.json` : `https://plc.directory/${did}`;
    return pdsFromDidDoc(await jfetch(docUrl)) ?? BLUESKY_ENTRYWAY;
  } catch {
    return BLUESKY_ENTRYWAY;
  }
}

const HINTS: [RegExp, string][] = [
  [/AuthenticationRequired|Invalid identifier or password/i, "Usuário ou senha de app incorretos. Confira o @ e crie uma senha de app em Configurações › Privacidade e segurança › Senhas de app."],
  [/AuthFactorTokenRequired/i, "A conta pede código de verificação por e-mail. Use uma senha de app (ela não pede código)."],
  [/RateLimitExceeded/i, "O Bluesky limitou as tentativas de login. Espere alguns minutos e tente de novo."],
];

// Conecta a conta com handle (ou e-mail) e senha de app.
export async function blueskyLogin(identifier: string, appPassword: string): Promise<DiscoveredAccount> {
  const id = normalizeHandle(identifier);
  const password = appPassword.trim();
  if (!id || !password) throw new Error("Informe o usuário do Bluesky e a senha de app.");
  const pds = await resolvePds(id);
  let s: Session;
  try {
    s = await jfetch<Session>(xrpc(pds, "com.atproto.server.createSession"), {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identifier: id, password }) });
  } catch (e) {
    const msg = (e as Error).message;
    const hint = HINTS.find(([re]) => re.test(msg));
    throw hint ? new Error(hint[1]) : e;
  }
  const serviceUrl = pdsFromDidDoc(s.didDoc) ?? pds;
  let name = `@${s.handle}`;
  try {
    const prof = await jfetch(`${xrpc(serviceUrl, "app.bsky.actor.getProfile")}?actor=${encodeURIComponent(s.did)}`, { headers: bearer(s.accessJwt) });
    if (prof.displayName) name = `${prof.displayName} (@${s.handle})`;
  } catch { /* nome é opcional */ }
  return { platform: "BLUESKY", externalId: s.did, providerUserId: s.did, name,
    accessToken: s.accessJwt, refreshToken: s.refreshJwt, expiresAt: jwtExpiry(s.accessJwt), serviceUrl };
}

export async function blueskyRefresh(serviceUrl: string, refreshJwt: string) {
  try {
    const s = await jfetch<Session>(xrpc(serviceUrl, "com.atproto.server.refreshSession"), { method: "POST", headers: bearer(refreshJwt) });
    return { accessToken: s.accessJwt, refreshToken: s.refreshJwt, expiresAt: jwtExpiry(s.accessJwt) };
  } catch (e) {
    throw new Error(`A sessão do Bluesky expirou. Reconecte a conta em Contas (${(e as Error).message}).`);
  }
}

// Encerra a sessão ao desconectar (falha não impede desconectar).
export async function blueskyLogout(serviceUrl: string, refreshJwt: string) {
  await fetch(xrpc(serviceUrl, "com.atproto.server.deleteSession"), { method: "POST", headers: bearer(refreshJwt) });
}

// Links e hashtags clicáveis: o Bluesky exige "facets" com posições em BYTES (UTF-8).
type Facet = { index: { byteStart: number; byteEnd: number }; features: Record<string, string>[] };
export function buildFacets(text: string): Facet[] {
  const facets: Facet[] = [];
  const bytePos = (i: number) => Buffer.byteLength(text.slice(0, i), "utf8");
  for (const m of text.matchAll(/https?:\/\/[^\s<>"']+[^\s<>"'.,;:!?)\]]/g)) {
    facets.push({ index: { byteStart: bytePos(m.index), byteEnd: bytePos(m.index + m[0].length) },
      features: [{ $type: "app.bsky.richtext.facet#link", uri: m[0] }] });
  }
  for (const m of text.matchAll(/(^|\s)#([\p{L}\p{N}_]*\p{L}[\p{L}\p{N}_]*)/gu)) {
    const start = m.index + m[1].length;
    facets.push({ index: { byteStart: bytePos(start), byteEnd: bytePos(start + 1 + m[2].length) },
      features: [{ $type: "app.bsky.richtext.facet#tag", tag: m[2] }] });
  }
  return facets;
}

// Fotos acima de ~1 MB são reduzidas (o Bluesky recusa maiores).
async function imageForBluesky(media: MediaFile): Promise<{ data: Buffer; mime: string; width?: number; height?: number }> {
  const original = fs.readFileSync(media.path);
  let sharp: typeof import("sharp").default;
  try {
    sharp = (await import("sharp")).default;
  } catch {
    if (original.length > IMAGE_MAX_BYTES) throw new Error("O Bluesky aceita fotos de até 1 MB.");
    return { data: original, mime: media.mime };
  }
  const meta = await sharp(original).metadata();
  if (original.length <= IMAGE_MAX_BYTES) return { data: original, mime: media.mime, width: meta.width, height: meta.height };
  for (const [size, quality] of [[2000, 85], [2000, 75], [1600, 75], [1200, 70], [1000, 60]]) {
    const { data, info } = await sharp(original).rotate().resize(size, size, { fit: "inside", withoutEnlargement: true })
      .jpeg({ quality }).toBuffer({ resolveWithObject: true });
    if (data.length <= IMAGE_MAX_BYTES) return { data, mime: "image/jpeg", width: info.width, height: info.height };
  }
  throw new Error("Não foi possível reduzir a foto para o limite de 1 MB do Bluesky.");
}

// Vídeo: o serviço de vídeo do Bluesky processa e grava no servidor da conta.
async function uploadVideo(acc: ConnectedAccount, pds: string, media: MediaFile) {
  const pdsHost = new URL(pds).host;
  const auth = await jfetch(`${xrpc(pds, "com.atproto.server.getServiceAuth")}?${new URLSearchParams({
    aud: `did:web:${pdsHost}`, lxm: "com.atproto.repo.uploadBlob", exp: String(Math.floor(Date.now() / 1000) + 60 * 30) })}`,
  { headers: bearer(acc.accessToken) });
  const data = fs.readFileSync(media.path);
  const up = await fetch(`${xrpc(VIDEO_SERVICE, "app.bsky.video.uploadVideo")}?${new URLSearchParams({ did: acc.externalId, name: media.name })}`, {
    method: "POST", headers: { ...bearer(auth.token), "Content-Type": media.mime, "Content-Length": String(data.length) }, body: data });
  const job = await up.json().catch(() => ({}));
  // 409 = o mesmo vídeo já foi enviado; o serviço devolve o jobId existente.
  const status = job.jobStatus ?? job;
  if (!up.ok && !status.jobId) throw new Error(`Bluesky recusou o vídeo: ${job.message || job.error || `HTTP ${up.status}`}`);
  let s = status;
  for (let i = 0; i < 150 && !s.blob; i++) {
    if (s.state === "JOB_STATE_FAILED") throw new Error(`Bluesky recusou o vídeo: ${s.error || s.message || "falha no processamento"}`);
    await sleep(2000);
    const r = await jfetch(`${xrpc(VIDEO_SERVICE, "app.bsky.video.getJobStatus")}?jobId=${encodeURIComponent(status.jobId)}`, { headers: bearer(acc.accessToken) });
    s = r.jobStatus ?? r;
  }
  if (!s.blob) throw new Error("O Bluesky demorou demais para processar o vídeo.");
  return s.blob;
}

export async function publishBluesky(acc: ConnectedAccount, media: MediaFile, caption: string): Promise<PublishResult> {
  const text = caption.trim();
  if (graphemeLength(text) > BLUESKY_MAX_CHARS) throw new Error(`O Bluesky aceita até ${BLUESKY_MAX_CHARS} caracteres.`);
  const pds = acc.serviceUrl || BLUESKY_ENTRYWAY;
  let embed: Record<string, unknown>;
  if (media.kind === "image") {
    const img = await imageForBluesky(media);
    const up = await jfetch(xrpc(pds, "com.atproto.repo.uploadBlob"), {
      method: "POST", headers: { ...bearer(acc.accessToken), "Content-Type": img.mime }, body: new Uint8Array(img.data) });
    embed = { $type: "app.bsky.embed.images", images: [{ alt: "", image: up.blob,
      ...(img.width && img.height ? { aspectRatio: { width: img.width, height: img.height } } : {}) }] };
  } else {
    embed = { $type: "app.bsky.embed.video", video: await uploadVideo(acc, pds, media) };
  }
  const facets = buildFacets(text);
  const r = await jfetch(xrpc(pds, "com.atproto.repo.createRecord"), {
    method: "POST", headers: { ...bearer(acc.accessToken), "Content-Type": "application/json" },
    body: JSON.stringify({ repo: acc.externalId, collection: "app.bsky.feed.post", record: {
      $type: "app.bsky.feed.post", text, createdAt: new Date().toISOString(), langs: ["pt"], embed,
      ...(facets.length ? { facets } : {}) } }) });
  const rkey = String(r.uri).split("/").pop();
  return { message: "Publicado no Bluesky", url: `https://bsky.app/profile/${acc.externalId}/post/${rkey}`, externalId: String(r.uri) };
}
