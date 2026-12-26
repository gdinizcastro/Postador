import fs from "node:fs";
import { BASE_URL, env } from "../env";
import { form, jfetch, sleep } from "./http";
import { tiktokMaxChars } from "./tiktok-shared";
import type { ConnectedAccount, DiscoveredAccount, MediaFile, PublishResult, TikTokOptions } from "./types";

const API = "https://open.tiktokapis.com";
const redirectUri = () => `${BASE_URL}/api/connect/tiktok/callback`;

// Insights do TikTok (visualizações e seguidores): escopos que exigem nova auditoria do app.
export const tiktokInsightsEnabled = () => env.INSIGHTS_TIKTOK === "true";
export const tiktokScopes = () => ["user.info.basic", "video.publish", ...(tiktokInsightsEnabled() ? ["video.list", "user.info.stats"] : [])];

export function tiktokAuthUrl(state: string) {
  return `https://www.tiktok.com/v2/auth/authorize/?${form({
    client_key: env.TIKTOK_CLIENT_KEY!, scope: tiktokScopes().join(","), response_type: "code",
    redirect_uri: redirectUri(), state })}`;
}

export async function tiktokCallback(code: string): Promise<DiscoveredAccount[]> {
  const t = await jfetch(`${API}/v2/oauth/token/`, {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: form({ client_key: env.TIKTOK_CLIENT_KEY!, client_secret: env.TIKTOK_CLIENT_SECRET!, code,
      grant_type: "authorization_code", redirect_uri: redirectUri() }) });
  if (!t.access_token) throw new Error(t.error_description || "TikTok não devolveu token");
  let name = "Conta TikTok";
  try {
    const u = await jfetch(`${API}/v2/user/info/?fields=open_id,display_name`, { headers: { Authorization: `Bearer ${t.access_token}` } });
    name = u.data?.user?.display_name || name;
  } catch { /* opcional */ }
  return [{ platform: "TIKTOK", externalId: t.open_id, name, subtitle: "TikTok", accessToken: t.access_token,
    refreshToken: t.refresh_token, expiresAt: new Date(Date.now() + t.expires_in * 1000) }];
}

export async function tiktokRefresh(refreshToken: string) {
  const t = await jfetch(`${API}/v2/oauth/token/`, {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: form({ client_key: env.TIKTOK_CLIENT_KEY!, client_secret: env.TIKTOK_CLIENT_SECRET!,
      grant_type: "refresh_token", refresh_token: refreshToken }) });
  if (!t.access_token) throw new Error("Falha ao renovar token do TikTok. Reconecte a conta.");
  return { accessToken: t.access_token as string, refreshToken: (t.refresh_token as string) || refreshToken,
    expiresAt: new Date(Date.now() + t.expires_in * 1000) };
}

// Revoga a autorização do usuário no TikTok (ao desconectar). Na próxima conexão o TikTok
// volta a mostrar a tela de consentimento.
export async function tiktokRevoke(accessToken: string) {
  if (!env.TIKTOK_CLIENT_KEY || !env.TIKTOK_CLIENT_SECRET) return;
  await jfetch(`${API}/v2/oauth/revoke/`, {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: form({ client_key: env.TIKTOK_CLIENT_KEY!, client_secret: env.TIKTOK_CLIENT_SECRET!, token: accessToken }) });
}

export type TikTokCreatorInfo = {
  nickname: string;
  username: string;
  avatarUrl: string | null;
  privacyOptions: string[];
  commentDisabled: boolean;
  duetDisabled: boolean;
  stitchDisabled: boolean;
  maxVideoSec: number | null;
};

// Dados atuais do criador (nome, privacidades permitidas, interações desligadas, duração máxima).
// As diretrizes do TikTok pedem que a tela de publicação consulte isso sempre que abrir.
export async function tiktokCreatorInfo(acc: ConnectedAccount): Promise<TikTokCreatorInfo> {
  const r = await jfetch(`${API}/v2/post/publish/creator_info/query/`, {
    method: "POST", headers: { Authorization: `Bearer ${acc.accessToken}`, "Content-Type": "application/json; charset=UTF-8" }, body: "{}" });
  const d = r.data ?? {};
  return {
    nickname: d.creator_nickname || d.creator_username || "Conta TikTok",
    username: d.creator_username || "",
    avatarUrl: d.creator_avatar_url || null,
    privacyOptions: Array.isArray(d.privacy_level_options) ? d.privacy_level_options : [],
    commentDisabled: !!d.comment_disabled,
    duetDisabled: !!d.duet_disabled,
    stitchDisabled: !!d.stitch_disabled,
    maxVideoSec: typeof d.max_video_post_duration_sec === "number" ? d.max_video_post_duration_sec : null,
  };
}

// Regras do TikTok (Media Transfer Guide): bloco entre 5 MB e 64 MB; vídeo até 64 MB pode ir num bloco só
// (chunk_size = video_size); total = floor(tamanho / bloco) e o último bloco absorve o resto (até 128 MB).
const MB = 1024 * 1024;
export function tiktokChunkPlan(size: number) {
  if (size <= 64 * MB) return { chunk: size, total: 1 };
  const chunk = 10 * MB;
  return { chunk, total: Math.floor(size / chunk) };
}

// Mensagens mais claras para erros comuns do TikTok antes da auditoria do app.
const TIKTOK_HINTS: Record<string, string> = {
  unaudited_client_can_only_post_to_private_accounts:
    "O app do TikTok ainda não foi auditado: só publica em contas PRIVADAS. Deixe a conta do TikTok como privada (Configurações e privacidade › Privacidade › Conta privada) e tente de novo.",
};

export async function publishTikTok(acc: ConnectedAccount, media: MediaFile, caption: string, privacy = "SELF_ONLY", opts: TikTokOptions = {}): Promise<PublishResult> {
  try {
    return await publishTikTokRaw(acc, media, caption, privacy, opts);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    const hint = Object.entries(TIKTOK_HINTS).find(([code]) => msg.includes(code));
    throw hint ? new Error(hint[1]) : e;
  }
}

async function publishTikTokRaw(acc: ConnectedAccount, media: MediaFile, caption: string, privacy: string, opts: TikTokOptions): Promise<PublishResult> {
  // Interações e divulgação comercial escolhidas na tela (nada vem ligado por padrão).
  const common = {
    privacy_level: privacy,
    disable_comment: !opts.allowComment,
    brand_organic_toggle: !!opts.brandOrganic,
    brand_content_toggle: !!opts.brandedContent,
  };
  const H = { Authorization: `Bearer ${acc.accessToken}`, "Content-Type": "application/json; charset=UTF-8" };
  let publishId: string;
  if (media.kind === "video") {
    const size = fs.statSync(media.path).size;
    const { chunk, total } = tiktokChunkPlan(size);
    const init = await jfetch(`${API}/v2/post/publish/video/init/`, { method: "POST", headers: H, body: JSON.stringify({
      post_info: { title: caption.slice(0, tiktokMaxChars("VIDEO")), ...common, disable_duet: !opts.allowDuet, disable_stitch: !opts.allowStitch },
      source_info: { source: "FILE_UPLOAD", video_size: size, chunk_size: chunk, total_chunk_count: total } }) });
    publishId = init.data.publish_id;
    const fh = fs.openSync(media.path, "r");
    try {
      for (let i = 0; i < total; i++) {
        const start = i * chunk, end = i === total - 1 ? size - 1 : start + chunk - 1;
        const buf = Buffer.alloc(end - start + 1);
        fs.readSync(fh, buf, 0, buf.length, start);
        const up = await fetch(init.data.upload_url, { method: "PUT", body: buf, headers: {
          "Content-Type": media.mime, "Content-Length": String(buf.length), "Content-Range": `bytes ${start}-${end}/${size}` } });
        if (!up.ok) throw new Error(`Falha no envio do bloco ${i + 1}/${total} (HTTP ${up.status})`);
      }
    } finally { fs.closeSync(fh); }
  } else {
    // Foto por URL exige o domínio verificado no painel do TikTok.
    const init = await jfetch(`${API}/v2/post/publish/content/init/`, { method: "POST", headers: H, body: JSON.stringify({
      post_info: { title: caption.slice(0, 90), description: caption.slice(0, tiktokMaxChars("IMAGE")), ...common },
      source_info: { source: "PULL_FROM_URL", photo_cover_index: 0, photo_images: [media.url] },
      post_mode: "DIRECT_POST", media_type: "PHOTO" }) });
    publishId = init.data.publish_id;
  }
  for (let i = 0; i < 60; i++) {
    await sleep(4000);
    const s = await jfetch(`${API}/v2/post/publish/status/fetch/`, { method: "POST", headers: H, body: JSON.stringify({ publish_id: publishId }) });
    // O TikTok não devolve um link direto; posts privados (SELF_ONLY) nem têm link público.
    if (s.data.status === "PUBLISH_COMPLETE") {
      // Post público: o TikTok devolve o id do vídeo (o nome do campo tem esse erro de grafia na API).
      const id = s.data.publicaly_available_post_id?.[0];
      return id ? { message: "Publicado no TikTok", externalId: String(id) } : { message: "Publicado no TikTok" };
    }
    if (s.data.status === "FAILED") throw new Error(`TikTok recusou: ${s.data.fail_reason || "motivo desconhecido"}`);
  }
  return { message: "Enviado ao TikTok; ainda processando (confira no app)." };
}
