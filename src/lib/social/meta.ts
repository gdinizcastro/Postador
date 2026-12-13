// Facebook (Páginas) e Instagram — publicados por chamadas SEPARADAS e independentes,
// nunca pelo "compartilhar no Instagram" do Facebook.
import fs from "node:fs";
import { BASE_URL, env } from "../env";
import { form, jfetch, sleep } from "./http";
import type { ConnectedAccount, DiscoveredAccount, MediaFile, PublishResult } from "./types";

const V = "v23.0"; // conferir a versão atual da Graph API ao subir para produção
const GRAPH = `https://graph.facebook.com/${V}`;
const GRAPH_VIDEO = `https://graph-video.facebook.com/${V}`;
const redirectUri = () => `${BASE_URL}/api/connect/meta/callback`;

export const META_SCOPES = [
  "pages_show_list",
  "pages_manage_posts",
  "pages_read_engagement",
  "business_management",
  "instagram_basic",
  "instagram_content_publish",
];

export function metaAuthUrl(state: string) {
  return `https://www.facebook.com/${V}/dialog/oauth?${form({
    client_id: env.META_APP_ID!,
    redirect_uri: redirectUri(),
    state,
    scope: META_SCOPES.join(","),
    response_type: "code",
  })}`;
}

export async function metaCallback(code: string): Promise<DiscoveredAccount[]> {
  const short = await jfetch(`${GRAPH}/oauth/access_token?${form({
    client_id: env.META_APP_ID!, client_secret: env.META_APP_SECRET!, redirect_uri: redirectUri(), code })}`);
  const long = await jfetch(`${GRAPH}/oauth/access_token?${form({
    grant_type: "fb_exchange_token", client_id: env.META_APP_ID!, client_secret: env.META_APP_SECRET!,
    fb_exchange_token: short.access_token })}`);
  // Tokens de Página obtidos de um token de usuário de longa duração não expiram.
  // Id do usuário com escopo do app: é o que a Meta manda no signed_request de
  // desautorização e de exclusão de dados.
  const me = await jfetch(`${GRAPH}/me?${form({ fields: "id", access_token: long.access_token })}`);
  const providerUserId = String(me.id);
  const pages = await jfetch(`${GRAPH}/me/accounts?${form({
    fields: "id,name,access_token,instagram_business_account{id,username}", limit: "100",
    access_token: long.access_token })}`);

  const found: DiscoveredAccount[] = [];
  for (const p of pages.data ?? []) {
    found.push({ platform: "FACEBOOK", externalId: p.id, name: p.name, subtitle: "Página do Facebook", accessToken: p.access_token, providerUserId });
    const ig = p.instagram_business_account;
    if (ig) found.push({ platform: "INSTAGRAM", externalId: ig.id, name: `@${ig.username}`, subtitle: `via Página ${p.name}`, accessToken: p.access_token, providerUserId });
  }
  return found;
}

export async function publishFacebook(acc: ConnectedAccount, media: MediaFile, caption: string): Promise<PublishResult> {
  const fd = new FormData();
  fd.append("access_token", acc.accessToken);
  fd.append("source", new Blob([fs.readFileSync(media.path)], { type: media.mime }), media.name);
  if (media.kind === "video") {
    fd.append("description", caption);
    const r = await jfetch(`${GRAPH_VIDEO}/${acc.externalId}/videos`, { method: "POST", body: fd });
    return { message: `Vídeo enviado ao Facebook (id ${r.id})`, url: `https://www.facebook.com/${acc.externalId}/videos/${r.id}` };
  }
  fd.append("caption", caption);
  fd.append("published", "true");
  const r = await jfetch(`${GRAPH}/${acc.externalId}/photos`, { method: "POST", body: fd });
  return { message: `Foto publicada no Facebook (id ${r.post_id || r.id})`, url: `https://www.facebook.com/${r.post_id || r.id}` };
}

export async function publishInstagram(acc: ConnectedAccount, media: MediaFile, caption: string): Promise<PublishResult> {
  if (!media.url.startsWith("https://"))
    throw new Error("O Instagram precisa baixar a mídia de uma URL pública HTTPS (PUBLIC_BASE_URL).");
  const body: Record<string, string> = { caption, access_token: acc.accessToken };
  if (media.kind === "video") {
    body.media_type = "REELS";
    body.video_url = media.url;
  } else {
    if (media.mime !== "image/jpeg") throw new Error("O Instagram aceita apenas JPEG para fotos.");
    body.image_url = media.url;
  }
  const c = await jfetch(`${GRAPH}/${acc.externalId}/media`, { method: "POST", body: form(body) });
  let ready = false;
  for (let i = 0; i < 90; i++) { // até ~7,5 min
    const s = await jfetch(`${GRAPH}/${c.id}?${form({ fields: "status_code,status", access_token: acc.accessToken })}`);
    if (s.status_code === "FINISHED") { ready = true; break; }
    if (s.status_code === "ERROR" || s.status_code === "EXPIRED") throw new Error(`Instagram recusou a mídia: ${s.status || s.status_code}`);
    await sleep(5000);
  }
  if (!ready) throw new Error("O Instagram demorou demais para processar a mídia.");
  const p = await jfetch(`${GRAPH}/${acc.externalId}/media_publish`, {
    method: "POST", body: form({ creation_id: c.id, access_token: acc.accessToken }) });
  // O link (permalink) vem numa consulta separada; se falhar, a publicação continua valendo.
  const link = await jfetch(`${GRAPH}/${p.id}?${form({ fields: "permalink", access_token: acc.accessToken })}`).catch(() => null);
  return { message: `Publicado no Instagram (id ${p.id})`, url: link?.permalink };
}
