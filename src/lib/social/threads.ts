// Threads (Meta). API gratuita; usa o App ID/Secret do caso de uso "Threads" no mesmo app da Meta.
// Como o Instagram, cria um container com a URL pública da mídia, espera processar e publica.
import { BASE_URL, env } from "../env";
import { form, jfetch, sleep } from "./http";
import { THREADS_MAX_CHARS } from "./limits";
import type { ConnectedAccount, DiscoveredAccount, MediaFile, PublishResult } from "./types";

export const THREADS_GRAPH = "https://graph.threads.com";
const GRAPH = THREADS_GRAPH;
const V = "v1.0";
export { THREADS_MAX_CHARS };
const redirectUri = () => `${BASE_URL}/api/connect/threads/callback`;
export const THREADS_SCOPES = ["threads_basic", "threads_content_publish"];
// Insights do Threads: só depois da aprovação da Meta (threads_manage_insights).
export const threadsInsightsEnabled = () => env.INSIGHTS_THREADS === "true";
// Comentários: só para quem tem a função ligada (ver src/lib/comments/config.ts).
export const THREADS_COMMENTS_SCOPES = ["threads_read_replies", "threads_manage_replies"];
export const threadsScopes = (comments = false) =>
  [...THREADS_SCOPES, ...(threadsInsightsEnabled() ? ["threads_manage_insights"] : []), ...(comments ? THREADS_COMMENTS_SCOPES : [])];

export function threadsAuthUrl(state: string, comments = false) {
  return `https://threads.com/oauth/authorize?${form({
    client_id: env.THREADS_APP_ID!, redirect_uri: redirectUri(), scope: threadsScopes(comments).join(","), response_type: "code", state })}`;
}

const longLived = (t: { access_token: string; expires_in?: number }) => ({
  accessToken: t.access_token,
  // Token longo vale 60 dias; renovamos antes de vencer (ver loadAccount).
  expiresAt: new Date(Date.now() + (t.expires_in ?? 60 * 24 * 3600) * 1000),
});

export async function threadsCallback(code: string): Promise<DiscoveredAccount[]> {
  const short = await jfetch(`${GRAPH}/oauth/access_token`, { method: "POST", body: form({
    client_id: env.THREADS_APP_ID!, client_secret: env.THREADS_APP_SECRET!, code,
    grant_type: "authorization_code", redirect_uri: redirectUri() }) });
  const long = await jfetch(`${GRAPH}/access_token?${form({
    grant_type: "th_exchange_token", client_secret: env.THREADS_APP_SECRET!, access_token: short.access_token })}`);
  const me = await jfetch(`${GRAPH}/${V}/me?${form({ fields: "id,username,name", access_token: long.access_token })}`);
  const userId = String(me.id ?? short.user_id);
  return [{ platform: "THREADS", externalId: userId, providerUserId: userId, name: `@${me.username}`, ...longLived(long) }];
}

// Renova o token longo (precisa ter pelo menos 24 h e ainda não ter vencido).
export async function threadsRefresh(accessToken: string) {
  const t = await jfetch(`${GRAPH}/refresh_access_token?${form({ grant_type: "th_refresh_token", access_token: accessToken })}`);
  return longLived(t);
}

export async function publishThreads(acc: ConnectedAccount, media: MediaFile, caption: string): Promise<PublishResult> {
  if ([...caption].length > THREADS_MAX_CHARS) throw new Error(`O Threads aceita até ${THREADS_MAX_CHARS} caracteres.`);
  if (!media.url.startsWith("https://"))
    throw new Error("O Threads precisa baixar a mídia de uma URL pública HTTPS (PUBLIC_BASE_URL).");
  const body: Record<string, string> = { text: caption, access_token: acc.accessToken };
  if (media.kind === "video") {
    body.media_type = "VIDEO";
    body.video_url = media.url;
  } else {
    body.media_type = "IMAGE";
    body.image_url = media.url;
  }
  const c = await jfetch(`${GRAPH}/${V}/${acc.externalId}/threads`, { method: "POST", body: form(body) });
  let ready = false;
  for (let i = 0; i < 90; i++) { // até ~7,5 min (vídeo)
    const s = await jfetch(`${GRAPH}/${V}/${c.id}?${form({ fields: "status,error_message", access_token: acc.accessToken })}`);
    if (s.status === "FINISHED") { ready = true; break; }
    if (s.status === "ERROR" || s.status === "EXPIRED") throw new Error(`Threads recusou a mídia: ${s.error_message || s.status}`);
    await sleep(media.kind === "video" ? 5000 : 2000);
  }
  if (!ready) throw new Error("O Threads demorou demais para processar a mídia.");
  const p = await jfetch(`${GRAPH}/${V}/${acc.externalId}/threads_publish`, {
    method: "POST", body: form({ creation_id: c.id, access_token: acc.accessToken }) });
  const link = await jfetch(`${GRAPH}/${V}/${p.id}?${form({ fields: "permalink", access_token: acc.accessToken })}`).catch(() => null);
  return { message: `Publicado no Threads (id ${p.id})`, url: link?.permalink, externalId: String(p.id) };
}
