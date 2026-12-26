// YouTube (Data API v3). Gratuito; a cota padrão do projeto é de 100 envios de vídeo por dia
// (somando todos os clientes). Para mais, pedir aumento no formulário de auditoria do Google.
// Só vídeo: o YouTube não aceita foto por esta API.
import fs from "node:fs";
import { Readable } from "node:stream";
import { BASE_URL, env } from "../env";
import { form, jfetch } from "./http";
import type { ConnectedAccount, DiscoveredAccount, MediaFile, PublishResult } from "./types";

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const API = "https://www.googleapis.com/youtube/v3";
const UPLOAD = "https://www.googleapis.com/upload/youtube/v3/videos";
const redirectUri = () => `${BASE_URL}/api/connect/youtube/callback`;
export const YOUTUBE_SCOPES = [
  "https://www.googleapis.com/auth/youtube.upload",
  "https://www.googleapis.com/auth/youtube.readonly", // nome e id do canal
];

// Comentários: só para quem tem a função ligada (ver src/lib/comments/config.ts).
export const YOUTUBE_COMMENTS_SCOPE = "https://www.googleapis.com/auth/youtube.force-ssl";

// Pode usar um cliente OAuth próprio ou o mesmo do login com Google.
export const youtubeClientId = () => env.YOUTUBE_CLIENT_ID || env.GOOGLE_CLIENT_ID;
const clientSecret = () => env.YOUTUBE_CLIENT_SECRET || env.GOOGLE_CLIENT_SECRET;
export const youtubeConfigured = () => Boolean(youtubeClientId() && clientSecret());

export function youtubeAuthUrl(state: string, comments = false) {
  return `https://accounts.google.com/o/oauth2/v2/auth?${form({
    client_id: youtubeClientId()!, redirect_uri: redirectUri(), response_type: "code",
    scope: [...YOUTUBE_SCOPES, ...(comments ? [YOUTUBE_COMMENTS_SCOPE] : [])].join(" "),
    // offline + consent: garante o refresh_token para publicar agendado sem a pessoa por perto.
    access_type: "offline", prompt: "consent", include_granted_scopes: "true", state })}`;
}

export async function youtubeCallback(code: string): Promise<DiscoveredAccount[]> {
  const t = await jfetch(TOKEN_URL, { method: "POST", body: form({
    code, client_id: youtubeClientId()!, client_secret: clientSecret()!, redirect_uri: redirectUri(), grant_type: "authorization_code" }) });
  const ch = await jfetch(`${API}/channels?${form({ part: "snippet", mine: "true" })}`, { headers: { Authorization: `Bearer ${t.access_token}` } });
  if (!ch.items?.length) throw new Error("Esta conta Google não tem canal no YouTube. Crie o canal e tente de novo.");
  const expiresAt = new Date(Date.now() + (t.expires_in ?? 3600) * 1000);
  return ch.items.map((c: { id: string; snippet?: { title?: string; customUrl?: string } }) => ({
    platform: "YOUTUBE" as const, externalId: c.id, name: c.snippet?.title || "Canal do YouTube",
    subtitle: c.snippet?.customUrl || undefined,
    accessToken: t.access_token, refreshToken: t.refresh_token, expiresAt }));
}

export async function youtubeRefresh(refreshToken: string) {
  const t = await jfetch(TOKEN_URL, { method: "POST", body: form({
    client_id: youtubeClientId()!, client_secret: clientSecret()!, refresh_token: refreshToken, grant_type: "refresh_token" }) })
    .catch((e: Error) => { throw new Error(`Falha ao renovar o acesso ao YouTube. Reconecte a conta (${e.message}).`); });
  return { accessToken: t.access_token as string, refreshToken: (t.refresh_token as string) || refreshToken,
    expiresAt: new Date(Date.now() + (t.expires_in ?? 3600) * 1000) };
}

// Revoga a autorização ao desconectar (falha não impede desconectar).
export async function youtubeRevoke(token: string) {
  await fetch(`https://oauth2.googleapis.com/revoke?${form({ token })}`, { method: "POST" });
}

// Título: primeira linha da legenda (até 100 caracteres; o YouTube não aceita < e >).
export function youtubeTitleAndDescription(caption: string) {
  const clean = caption.replace(/[<>]/g, "").trim();
  const first = clean.split("\n").find((l) => l.trim())?.trim() || "Vídeo";
  const chars = [...first];
  const title = chars.length <= 100 ? first : `${chars.slice(0, 99).join("").trimEnd()}…`;
  let description = clean;
  while (Buffer.byteLength(description, "utf8") > 5000) description = [...description].slice(0, -50).join("");
  return { title, description };
}

const HINTS: [RegExp, string][] = [
  [/quotaExceeded|exceeded your quota|uploadLimitExceeded/i, "O limite diário de envios ao YouTube foi atingido. A publicação será tentada de novo; se continuar, tente amanhã."],
  [/youtubeSignupRequired/i, "Esta conta Google ainda não tem canal no YouTube."],
];

export async function publishYouTube(acc: ConnectedAccount, media: MediaFile, caption: string): Promise<PublishResult> {
  if (media.kind !== "video") throw new Error("O YouTube só aceita vídeo.");
  const { title, description } = youtubeTitleAndDescription(caption);
  const size = fs.statSync(media.path).size;
  try {
    // Envio "resumable": a primeira chamada devolve a URL para onde o arquivo vai.
    const start = await fetch(`${UPLOAD}?${form({ uploadType: "resumable", part: "snippet,status" })}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${acc.accessToken}`, "Content-Type": "application/json; charset=UTF-8",
        "X-Upload-Content-Length": String(size), "X-Upload-Content-Type": media.mime },
      body: JSON.stringify({
        snippet: { title, description, categoryId: "22" },
        status: { privacyStatus: "public", selfDeclaredMadeForKids: false },
      }),
    });
    const location = start.headers.get("location");
    if (!start.ok || !location) {
      const j = await start.json().catch(() => ({}));
      throw new Error(j.error?.message || j.error?.errors?.[0]?.reason || `HTTP ${start.status}`);
    }
    // O arquivo vai direto do disco (sem carregar o vídeo inteiro na memória).
    const video = await jfetch(location, {
      method: "PUT", headers: { "Content-Type": media.mime, "Content-Length": String(size) },
      body: Readable.toWeb(fs.createReadStream(media.path)) as ReadableStream, duplex: "half",
    } as RequestInit);
    return { message: `Vídeo enviado ao YouTube (id ${video.id})`, url: `https://www.youtube.com/watch?v=${video.id}`, externalId: String(video.id) };
  } catch (e) {
    const msg = (e as Error).message;
    const hint = HINTS.find(([re]) => re.test(msg));
    throw hint ? new Error(hint[1]) : e;
  }
}
