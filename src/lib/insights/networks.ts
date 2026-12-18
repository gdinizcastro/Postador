// Insights: leitura das métricas em cada rede.
// Cada rede tem o modo básico (permissões que o app já tem) e, quando existir, o completo
// (permissão que depende de aprovação da rede; ligado por variável no .env, ver env.ts).
import type { Platform } from "@/generated/prisma/enums";
import { GRAPH, metaInsightsFull } from "../social/meta";
import { THREADS_GRAPH, threadsInsightsEnabled } from "../social/threads";
import { tiktokInsightsEnabled } from "../social/tiktok";
import { pinterestApi } from "../social/pinterest";
import { form, jfetch } from "../social/http";
import type { ConnectedAccount } from "../social/types";

export type PostStats = {
  views?: number | null; reach?: number | null; likes?: number | null; comments?: number | null;
  shares?: number | null; saves?: number | null; clicks?: number | null;
};
export type AccountStats = { followers?: number | null; views?: number | null; reach?: number | null };

export type InsightsReader = {
  account: (acc: ConnectedAccount) => Promise<AccountStats>;
  // ids = externalPostId de cada publicação. Devolve só os posts que a rede respondeu.
  posts: (acc: ConnectedAccount, ids: string[]) => Promise<Map<string, PostStats>>;
  // Troca um id provisório pelo id definitivo do post (Facebook: vídeo → post da Página).
  resolveId?: (acc: ConnectedAccount, id: string) => Promise<string | null>;
};

// Aviso mostrado quando a permissão completa está ligada mas a conta ainda não a concedeu.
export const RECONNECT_FOR_FULL = "Reconecte a conta na tela Contas para liberar alcance e visualizações.";

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && /^\d+$/.test(v) ? Number(v) : null);

// Valor de uma métrica no formato da Graph API (Facebook, Instagram, Threads):
// { name, total_value: { value } } ou { name, values: [{ value }] } (pega o mais recente).
type GraphMetric = { name: string; total_value?: { value?: unknown }; values?: { value?: unknown }[] };
export function graphMetrics(data: GraphMetric[] | undefined): Record<string, number | null> {
  const out: Record<string, number | null> = {};
  for (const m of data ?? []) out[m.name] = num(m.total_value?.value ?? m.values?.at(-1)?.value);
  return out;
}

// Roda uma função por post sem deixar a falha de um derrubar os outros.
async function eachPost(ids: string[], fn: (id: string) => Promise<PostStats>) {
  const out = new Map<string, PostStats>();
  for (const id of ids) {
    try {
      out.set(id, await fn(id));
    } catch { /* post apagado na rede ou sem acesso: fica sem atualizar */ }
  }
  return out;
}

const chunks = <T,>(arr: T[], size: number) => Array.from({ length: Math.ceil(arr.length / size) }, (_, i) => arr.slice(i * size, (i + 1) * size));

// Erro de permissão da Graph API (falta a permissão nova: a pessoa precisa reconectar).
export const isPermissionError = (e: unknown) => /permission|#10\b|#200\b|\(#10\)|\(#200\)|not authorized|scope|OAuthException/i.test((e as Error)?.message ?? "");
export class NeedsReconnect extends Error {}

const yesterdayRange = () => {
  const until = Math.floor(Date.now() / 1000);
  return { since: String(until - 86_400), until: String(until) };
};

// ---------- Facebook (Páginas) ----------
const facebook: InsightsReader = {
  async account(acc) {
    const t = acc.accessToken;
    const p = await jfetch(`${GRAPH}/${acc.externalId}?${form({ fields: "followers_count,fan_count", access_token: t })}`);
    const out: AccountStats = { followers: num(p.followers_count) ?? num(p.fan_count) };
    if (metaInsightsFull()) {
      try {
        const r = await jfetch(`${GRAPH}/${acc.externalId}/insights?${form({ metric: "page_media_view,page_total_media_view_unique", period: "day", access_token: t })}`);
        const m = graphMetrics(r.data);
        Object.assign(out, { views: m.page_media_view, reach: m.page_total_media_view_unique });
      } catch (e) {
        if (isPermissionError(e)) throw new NeedsReconnect(RECONNECT_FOR_FULL, { cause: out });
        throw e;
      }
    }
    return out;
  },
  posts: (acc, ids) => eachPost(ids, async (id) => {
    const t = acc.accessToken;
    const p = await jfetch(`${GRAPH}/${id}?${form({
      fields: "reactions.summary(total_count).limit(0),comments.summary(total_count).limit(0),shares", access_token: t })}`);
    const out: PostStats = {
      likes: num(p.reactions?.summary?.total_count), comments: num(p.comments?.summary?.total_count), shares: num(p.shares?.count) ?? 0 };
    if (metaInsightsFull()) {
      const r = await jfetch(`${GRAPH}/${id}/insights?${form({ metric: "post_media_view,post_total_media_view_unique,post_clicks", access_token: t })}`).catch(() => null);
      if (r) {
        const m = graphMetrics(r.data);
        Object.assign(out, { views: m.post_media_view, reach: m.post_total_media_view_unique, clicks: m.post_clicks });
      }
    }
    return out;
  }),
  // Vídeo e Reels: a publicação devolve o id do vídeo; as métricas ficam no post da Página.
  async resolveId(acc, id) {
    if (!id.startsWith("video:")) return id;
    const v = await jfetch(`${GRAPH}/${id.slice(6)}?${form({ fields: "post_id", access_token: acc.accessToken })}`).catch(() => null);
    if (!v?.post_id) return null;
    const postId = String(v.post_id);
    return postId.includes("_") ? postId : `${acc.externalId}_${postId}`;
  },
};

// ---------- Instagram ----------
const instagram: InsightsReader = {
  async account(acc) {
    const t = acc.accessToken;
    const p = await jfetch(`${GRAPH}/${acc.externalId}?${form({ fields: "followers_count", access_token: t })}`);
    const out: AccountStats = { followers: num(p.followers_count) };
    if (metaInsightsFull()) {
      try {
        const r = await jfetch(`${GRAPH}/${acc.externalId}/insights?${form({
          metric: "reach,views", period: "day", metric_type: "total_value", ...yesterdayRange(), access_token: t })}`);
        const m = graphMetrics(r.data);
        Object.assign(out, { views: m.views, reach: m.reach });
      } catch (e) {
        if (isPermissionError(e)) throw new NeedsReconnect(RECONNECT_FOR_FULL, { cause: out });
        throw e;
      }
    }
    return out;
  },
  posts: (acc, ids) => eachPost(ids, async (id) => {
    const t = acc.accessToken;
    const p = await jfetch(`${GRAPH}/${id}?${form({ fields: "like_count,comments_count", access_token: t })}`);
    const out: PostStats = { likes: num(p.like_count), comments: num(p.comments_count) };
    if (metaInsightsFull()) {
      const r = await jfetch(`${GRAPH}/${id}/insights?${form({ metric: "views,reach,saved,shares", access_token: t })}`).catch(() => null);
      if (r) {
        const m = graphMetrics(r.data);
        Object.assign(out, { views: m.views, reach: m.reach, saves: m.saved, shares: m.shares });
      }
    }
    return out;
  }),
};

// ---------- Threads (só com threads_manage_insights) ----------
const threads: InsightsReader = {
  async account(acc) {
    try {
      const r = await jfetch(`${THREADS_GRAPH}/v1.0/${acc.externalId}/threads_insights?${form({ metric: "followers_count", access_token: acc.accessToken })}`);
      return { followers: graphMetrics(r.data).followers_count };
    } catch (e) {
      if (isPermissionError(e)) throw new NeedsReconnect("Reconecte a conta do Threads na tela Contas para liberar as métricas.");
      throw e;
    }
  },
  posts: (acc, ids) => eachPost(ids, async (id) => {
    const r = await jfetch(`${THREADS_GRAPH}/v1.0/${id}/insights?${form({ metric: "views,likes,replies,reposts,quotes,shares", access_token: acc.accessToken })}`);
    const m = graphMetrics(r.data);
    return { views: m.views, likes: m.likes, comments: m.replies, shares: (m.reposts ?? 0) + (m.quotes ?? 0) + (m.shares ?? 0) };
  }),
};

// ---------- TikTok (só com video.list + user.info.stats) ----------
const TIKTOK_API = "https://open.tiktokapis.com";
const tiktok: InsightsReader = {
  async account(acc) {
    try {
      const u = await jfetch(`${TIKTOK_API}/v2/user/info/?fields=follower_count`, { headers: { Authorization: `Bearer ${acc.accessToken}` } });
      return { followers: num(u.data?.user?.follower_count) };
    } catch (e) {
      if (/scope|permission|access_token_invalid|unauthorized/i.test((e as Error).message)) throw new NeedsReconnect("Reconecte a conta do TikTok na tela Contas para liberar as métricas.");
      throw e;
    }
  },
  async posts(acc, ids) {
    const out = new Map<string, PostStats>();
    for (const part of chunks(ids, 20)) {
      const r = await jfetch(`${TIKTOK_API}/v2/video/query/?fields=id,view_count,like_count,comment_count,share_count`, {
        method: "POST", headers: { Authorization: `Bearer ${acc.accessToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({ filters: { video_ids: part } }) });
      for (const v of r.data?.videos ?? [])
        out.set(String(v.id), { views: num(v.view_count), likes: num(v.like_count), comments: num(v.comment_count), shares: num(v.share_count) });
    }
    return out;
  },
};

// ---------- YouTube (youtube.readonly, que já temos) ----------
const YT = "https://www.googleapis.com/youtube/v3";
const youtube: InsightsReader = {
  async account(acc) {
    const r = await jfetch(`${YT}/channels?${form({ part: "statistics", id: acc.externalId })}`, { headers: { Authorization: `Bearer ${acc.accessToken}` } });
    const s = r.items?.[0]?.statistics ?? {};
    // Canal que esconde o número de inscritos: fica sem o número.
    return { followers: s.hiddenSubscriberCount ? null : num(s.subscriberCount) };
  },
  async posts(acc, ids) {
    const out = new Map<string, PostStats>();
    for (const part of chunks(ids, 50)) {
      const r = await jfetch(`${YT}/videos?${form({ part: "statistics", id: part.join(",") })}`, { headers: { Authorization: `Bearer ${acc.accessToken}` } });
      for (const v of r.items ?? []) {
        const s = v.statistics ?? {};
        out.set(String(v.id), { views: num(s.viewCount), likes: num(s.likeCount), comments: num(s.commentCount) });
      }
    }
    return out;
  },
};

// ---------- Pinterest (pins:read e user_accounts:read, que já temos) ----------
const dateOnly = (d: Date) => d.toISOString().slice(0, 10);
const pinterest: InsightsReader = {
  async account(acc) {
    const u = await jfetch(`${pinterestApi()}/user_account`, { headers: { Authorization: `Bearer ${acc.accessToken}` } });
    return { followers: num(u.follower_count), views: null };
  },
  posts: (acc, ids) => eachPost(ids, async (id) => {
    // A API aceita até 90 dias para trás.
    const r = await jfetch(`${pinterestApi()}/pins/${id}/analytics?${form({
      start_date: dateOnly(new Date(Date.now() - 89 * 86_400_000)), end_date: dateOnly(new Date()),
      metric_types: "IMPRESSION,SAVE,PIN_CLICK,OUTBOUND_CLICK,TOTAL_COMMENTS,TOTAL_REACTIONS", app_types: "ALL" })}`,
    { headers: { Authorization: `Bearer ${acc.accessToken}` } });
    const s = r.all?.summary_metrics ?? {};
    return { views: num(s.IMPRESSION), saves: num(s.SAVE), clicks: (num(s.PIN_CLICK) ?? 0) + (num(s.OUTBOUND_CLICK) ?? 0),
      comments: num(s.TOTAL_COMMENTS), likes: num(s.TOTAL_REACTIONS) };
  }),
};

// ---------- Bluesky (dados públicos) ----------
const BSKY_PUBLIC = "https://public.api.bsky.app/xrpc";
const bluesky: InsightsReader = {
  async account(acc) {
    const p = await jfetch(`${BSKY_PUBLIC}/app.bsky.actor.getProfile?actor=${encodeURIComponent(acc.externalId)}`);
    return { followers: num(p.followersCount) };
  },
  async posts(_acc, ids) {
    const out = new Map<string, PostStats>();
    for (const part of chunks(ids, 25)) {
      const r = await jfetch(`${BSKY_PUBLIC}/app.bsky.feed.getPosts?${part.map((u) => `uris=${encodeURIComponent(u)}`).join("&")}`);
      for (const p of r.posts ?? [])
        out.set(String(p.uri), { likes: num(p.likeCount), comments: num(p.replyCount), shares: (num(p.repostCount) ?? 0) + (num(p.quoteCount) ?? 0) });
    }
    return out;
  },
};

// Redes com Insights ligados agora. Threads e TikTok entram quando a permissão for aprovada;
// o X fica de fora (a API cobra por leitura).
export function insightsReader(platform: Platform): InsightsReader | null {
  switch (platform) {
    case "FACEBOOK": return facebook;
    case "INSTAGRAM": return instagram;
    case "YOUTUBE": return youtube;
    case "PINTEREST": return pinterest;
    case "BLUESKY": return bluesky;
    case "THREADS": return threadsInsightsEnabled() ? threads : null;
    case "TIKTOK": return tiktokInsightsEnabled() ? tiktok : null;
    default: return null;
  }
}

// O que cada rede mostra (texto do aviso na tela de Insights).
export function insightsCoverage(platform: Platform): "full" | "basic" | "pending" | "none" {
  switch (platform) {
    case "FACEBOOK": case "INSTAGRAM": return metaInsightsFull() ? "full" : "basic";
    case "THREADS": return threadsInsightsEnabled() ? "full" : "pending";
    case "TIKTOK": return tiktokInsightsEnabled() ? "full" : "pending";
    case "YOUTUBE": case "PINTEREST": case "BLUESKY": return "full";
    default: return "none";
  }
}
