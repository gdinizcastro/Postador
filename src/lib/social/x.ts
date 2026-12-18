import crypto from "node:crypto";
import fs from "node:fs";
import { BASE_URL, env } from "../env";
import { form, jfetch, sleep } from "./http";
import type { ConnectedAccount, DiscoveredAccount, MediaFile, PublishResult } from "./types";

const API = "https://api.x.com";
const redirectUri = () => `${BASE_URL}/api/connect/x/callback`;
const basic = (): Record<string, string> =>
  env.X_CLIENT_SECRET ? { Authorization: "Basic " + Buffer.from(`${env.X_CLIENT_ID}:${env.X_CLIENT_SECRET}`).toString("base64") } : {};

export function newPkceVerifier() {
  return crypto.randomBytes(32).toString("base64url");
}

export function xAuthUrl(state: string, verifier: string) {
  const challenge = crypto.createHash("sha256").update(verifier).digest("base64url");
  return `https://x.com/i/oauth2/authorize?${form({
    response_type: "code", client_id: env.X_CLIENT_ID!, redirect_uri: redirectUri(),
    scope: "tweet.read tweet.write users.read media.write offline.access",
    state, code_challenge: challenge, code_challenge_method: "S256" })}`;
}

export async function xCallback(code: string, verifier: string): Promise<DiscoveredAccount[]> {
  const t = await jfetch(`${API}/2/oauth2/token`, {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", ...basic() },
    body: form({ code, grant_type: "authorization_code", client_id: env.X_CLIENT_ID!, redirect_uri: redirectUri(), code_verifier: verifier }) });
  const me = await jfetch(`${API}/2/users/me`, { headers: { Authorization: `Bearer ${t.access_token}` } });
  return [{ platform: "X", externalId: me.data.id, name: `@${me.data.username}`, subtitle: "X (Twitter)",
    accessToken: t.access_token, refreshToken: t.refresh_token, expiresAt: new Date(Date.now() + t.expires_in * 1000) }];
}

export async function xRefresh(refreshToken: string) {
  const t = await jfetch(`${API}/2/oauth2/token`, {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", ...basic() },
    body: form({ grant_type: "refresh_token", refresh_token: refreshToken, client_id: env.X_CLIENT_ID! }) });
  return { accessToken: t.access_token as string, refreshToken: (t.refresh_token as string) || refreshToken,
    expiresAt: new Date(Date.now() + t.expires_in * 1000) };
}

export async function publishX(acc: ConnectedAccount, media: MediaFile, caption: string): Promise<PublishResult> {
  const A = { Authorization: `Bearer ${acc.accessToken}` };
  let mediaId: string;
  if (media.kind === "image") {
    const fd = new FormData();
    fd.append("media", new Blob([fs.readFileSync(media.path)], { type: media.mime }), media.name);
    fd.append("media_category", "tweet_image");
    fd.append("media_type", media.mime);
    const r = await jfetch(`${API}/2/media/upload`, { method: "POST", headers: A, body: fd });
    mediaId = (r.data || r).id;
  } else {
    const buf = fs.readFileSync(media.path);
    const init = await jfetch(`${API}/2/media/upload/initialize`, { method: "POST", headers: { ...A, "Content-Type": "application/json" },
      body: JSON.stringify({ media_type: media.mime, total_bytes: buf.length, media_category: "tweet_video" }) });
    mediaId = (init.data || init).id;
    const CH = 4 * 1024 * 1024;
    for (let i = 0, off = 0; off < buf.length; i++, off += CH) {
      const fd = new FormData();
      fd.append("segment_index", String(i));
      fd.append("media", new Blob([buf.subarray(off, off + CH)]), "chunk");
      await jfetch(`${API}/2/media/upload/${mediaId}/append`, { method: "POST", headers: A, body: fd });
    }
    let fin = (await jfetch(`${API}/2/media/upload/${mediaId}/finalize`, { method: "POST", headers: A })).data || {};
    for (let i = 0; i < 60 && fin.processing_info && ["pending", "in_progress"].includes(fin.processing_info.state); i++) {
      await sleep((fin.processing_info.check_after_secs || 3) * 1000);
      const s = await jfetch(`${API}/2/media/upload?${form({ command: "STATUS", media_id: mediaId })}`, { headers: A });
      fin = s.data || s;
    }
    if (fin.processing_info?.state === "failed") throw new Error("X recusou o vídeo: " + JSON.stringify(fin.processing_info.error || {}));
  }
  const tw = await jfetch(`${API}/2/tweets`, { method: "POST", headers: { ...A, "Content-Type": "application/json" },
    body: JSON.stringify({ text: caption, media: { media_ids: [String(mediaId)] } }) });
  return { message: `Post publicado no X (id ${tw.data.id})`, url: `https://x.com/i/web/status/${tw.data.id}`, externalId: String(tw.data.id) };
}
