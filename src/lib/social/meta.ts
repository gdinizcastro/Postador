// Facebook (Páginas) e Instagram — publicados por chamadas SEPARADAS e independentes,
// nunca pelo "compartilhar no Instagram" do Facebook.
import fs from "node:fs";
import { BASE_URL, env } from "../env";
import { form, jfetch, sleep } from "./http";
import type { ConnectedAccount, DiscoveredAccount, MediaFile, MetaFormat, PublishResult } from "./types";

const V = "v23.0"; // conferir a versão atual da Graph API ao subir para produção
export const GRAPH = `https://graph.facebook.com/${V}`;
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
// Insights completos (alcance, visualizações, salvos): só depois da aprovação da Meta.
export const META_INSIGHTS_SCOPES = ["read_insights", "instagram_manage_insights"];
export const metaInsightsFull = () => env.INSIGHTS_META_FULL === "true";
// Comentários: só para quem tem a função ligada (ver src/lib/comments/config.ts).
export const META_COMMENTS_SCOPES = ["pages_read_user_content", "pages_manage_engagement", "instagram_manage_comments"];
export const metaScopes = (comments = false) =>
  [...META_SCOPES, ...(metaInsightsFull() ? META_INSIGHTS_SCOPES : []), ...(comments ? META_COMMENTS_SCOPES : [])];

export function metaAuthUrl(state: string, comments = false) {
  return `https://www.facebook.com/${V}/dialog/oauth?${form({
    client_id: env.META_APP_ID!,
    redirect_uri: redirectUri(),
    state,
    scope: metaScopes(comments).join(","),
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

// Envia o vídeo para o upload_url do Facebook (rupload) em uma requisição só.
async function ruploadVideo(uploadUrl: string, accessToken: string, media: MediaFile) {
  const data = fs.readFileSync(media.path);
  await jfetch(uploadUrl, {
    method: "POST",
    headers: { Authorization: `OAuth ${accessToken}`, offset: "0", file_size: String(data.length), "Content-Type": "application/octet-stream" },
    body: data,
  });
}

// Espera o Facebook processar o vídeo (Reels e Stories) antes de publicar.
async function waitVideoReady(videoId: string, accessToken: string) {
  for (let i = 0; i < 90; i++) { // até ~7,5 min
    const s = await jfetch(`${GRAPH}/${videoId}?${form({ fields: "status", access_token: accessToken })}`);
    const st = s.status ?? {};
    if (st.video_status === "error" || st.processing_phase?.status === "error")
      throw new Error(`O Facebook recusou o vídeo: ${st.processing_phase?.error?.message ?? st.video_status}`);
    if (st.uploading_phase?.status === "complete" && st.processing_phase?.status !== "in_progress") return;
    await sleep(5000);
  }
  throw new Error("O Facebook demorou demais para processar o vídeo.");
}

export async function publishFacebook(acc: ConnectedAccount, media: MediaFile, caption: string, format: MetaFormat = "FEED"): Promise<PublishResult> {
  const page = acc.externalId, token = acc.accessToken;
  if (format === "REELS") {
    if (media.kind !== "video") throw new Error("Reels do Facebook só aceita vídeo.");
    const init = await jfetch(`${GRAPH}/${page}/video_reels`, { method: "POST", body: form({ upload_phase: "start", access_token: token }) });
    await ruploadVideo(init.upload_url, token, media);
    await waitVideoReady(init.video_id, token);
    await jfetch(`${GRAPH}/${page}/video_reels`, { method: "POST", body: form({
      upload_phase: "finish", video_id: init.video_id, video_state: "PUBLISHED", description: caption, access_token: token }) });
    return { message: `Reels publicado no Facebook (id ${init.video_id})`, url: `https://www.facebook.com/reel/${init.video_id}`, externalId: `video:${init.video_id}` };
  }
  if (format === "STORY") {
    // Story não tem legenda: a imagem ou o vídeo vão sozinhos.
    if (media.kind === "video") {
      const init = await jfetch(`${GRAPH}/${page}/video_stories`, { method: "POST", body: form({ upload_phase: "start", access_token: token }) });
      await ruploadVideo(init.upload_url, token, media);
      await waitVideoReady(init.video_id, token);
      const r = await jfetch(`${GRAPH}/${page}/video_stories`, { method: "POST", body: form({
        upload_phase: "finish", video_id: init.video_id, access_token: token }) });
      return { message: `Story publicado no Facebook (id ${r.post_id ?? init.video_id})` };
    }
    const fd = new FormData();
    fd.append("access_token", token);
    fd.append("published", "false");
    fd.append("source", new Blob([fs.readFileSync(media.path)], { type: media.mime }), media.name);
    const photo = await jfetch(`${GRAPH}/${page}/photos`, { method: "POST", body: fd });
    const r = await jfetch(`${GRAPH}/${page}/photo_stories`, { method: "POST", body: form({ photo_id: photo.id, access_token: token }) });
    return { message: `Story publicado no Facebook (id ${r.post_id ?? photo.id})` };
  }
  const fd = new FormData();
  fd.append("access_token", token);
  fd.append("source", new Blob([fs.readFileSync(media.path)], { type: media.mime }), media.name);
  if (media.kind === "video") {
    fd.append("description", caption);
    const r = await jfetch(`${GRAPH_VIDEO}/${page}/videos`, { method: "POST", body: fd });
    return { message: `Vídeo enviado ao Facebook (id ${r.id})`, url: `https://www.facebook.com/${page}/videos/${r.id}`, externalId: `video:${r.id}` };
  }
  fd.append("caption", caption);
  fd.append("published", "true");
  const r = await jfetch(`${GRAPH}/${page}/photos`, { method: "POST", body: fd });
  return { message: `Foto publicada no Facebook (id ${r.post_id || r.id})`, url: `https://www.facebook.com/${r.post_id || r.id}`, externalId: String(r.post_id || r.id) };
}

export async function publishInstagram(acc: ConnectedAccount, media: MediaFile, caption: string, format: MetaFormat = "FEED"): Promise<PublishResult> {
  if (!media.url.startsWith("https://"))
    throw new Error("O Instagram precisa baixar a mídia de uma URL pública HTTPS (PUBLIC_BASE_URL).");
  const story = format === "STORY";
  // Story não tem legenda. Vídeo no feed do Instagram é sempre Reels.
  const body: Record<string, string> = story ? { access_token: acc.accessToken } : { caption, access_token: acc.accessToken };
  if (story) body.media_type = "STORIES";
  if (media.kind === "video") {
    if (!story) body.media_type = "REELS";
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
  const what = story ? "Story publicado" : media.kind === "video" ? "Reels publicado" : "Publicado";
  return { message: `${what} no Instagram (id ${p.id})`, url: link?.permalink, externalId: story ? undefined : String(p.id) };
}
