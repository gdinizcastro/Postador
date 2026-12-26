// Comentários em cada rede: ler, comentar, responder, ocultar e excluir.
// Nada é guardado no banco: os comentários são lidos da rede na hora em que a tela abre.
import { BLUESKY_ENTRYWAY, buildFacets } from "../social/bluesky";
import { form, jfetch, sleep } from "../social/http";
import { GRAPH } from "../social/meta";
import { THREADS_GRAPH } from "../social/threads";
import type { ConnectedAccount } from "../social/types";
import type { Platform } from "@/generated/prisma/enums";

export type NetComment = {
  id: string;
  author: string;
  text: string;
  createdAt: Date;
  mine: boolean; // escrito pela própria conta conectada
  hidden: boolean;
  canHide: boolean;
  canDelete: boolean;
  replies: NetComment[];
  cid?: string; // Bluesky: versão do comentário, exigida para responder
};

// postId = externalPostId da publicação.
export type CommentsClient = {
  list: (acc: ConnectedAccount, postId: string) => Promise<NetComment[]>;
  create: (acc: ConnectedAccount, postId: string, text: string) => Promise<void>;
  reply: (acc: ConnectedAccount, postId: string, to: NetComment, text: string) => Promise<void>;
  hide?: (acc: ConnectedAccount, c: NetComment, hidden: boolean) => Promise<void>;
  remove?: (acc: ConnectedAccount, c: NetComment) => Promise<void>;
};

const PAGE = "50";
const post = (url: string, body: Record<string, string>) => jfetch(url, { method: "POST", body: form(body) });
const bearer = (acc: ConnectedAccount) => ({ Authorization: `Bearer ${acc.accessToken}` });
const json = (acc: ConnectedAccount, body: unknown): RequestInit =>
  ({ method: "POST", headers: { ...bearer(acc), "Content-Type": "application/json" }, body: JSON.stringify(body) });

// ---------- Facebook (pages_read_user_content + pages_manage_engagement) ----------
type FbComment = { id: string; message?: string; created_time: string; is_hidden?: boolean; from?: { id: string; name: string }; comments?: { data: FbComment[] } };
// Vídeo e Reels ficam como "video:<id>" até os Insights acharem o post; o id do vídeo também aceita comentários.
const fbId = (id: string) => id.replace(/^video:/, "");
const fbComment = (acc: ConnectedAccount) => (c: FbComment): NetComment => {
  const mine = c.from?.id === acc.externalId;
  return {
    // O Facebook só informa o autor quando a pessoa permite.
    id: c.id, author: c.from?.name ?? "Pessoa no Facebook", text: c.message ?? "", createdAt: new Date(c.created_time),
    mine, hidden: !!c.is_hidden, canHide: !mine, canDelete: true, replies: (c.comments?.data ?? []).map(fbComment(acc)),
  };
};
const facebook: CommentsClient = {
  async list(acc, postId) {
    const fields = "id,message,created_time,is_hidden,from{id,name}";
    const r = await jfetch(`${GRAPH}/${fbId(postId)}/comments?${form({
      fields: `${fields},comments.limit(${PAGE}){${fields}}`, order: "reverse_chronological", limit: PAGE, access_token: acc.accessToken })}`);
    return (r.data ?? []).map(fbComment(acc));
  },
  async create(acc, postId, text) { await post(`${GRAPH}/${fbId(postId)}/comments`, { message: text, access_token: acc.accessToken }); },
  async reply(acc, _postId, to, text) { await post(`${GRAPH}/${to.id}/comments`, { message: text, access_token: acc.accessToken }); },
  async hide(acc, c, hidden) { await post(`${GRAPH}/${c.id}`, { is_hidden: String(hidden), access_token: acc.accessToken }); },
  async remove(acc, c) { await jfetch(`${GRAPH}/${c.id}?${form({ access_token: acc.accessToken })}`, { method: "DELETE" }); },
};

// ---------- Instagram (instagram_manage_comments) ----------
type IgComment = { id: string; text?: string; username?: string; timestamp: string; hidden?: boolean; from?: { id: string; username?: string }; replies?: { data: IgComment[] } };
const igComment = (acc: ConnectedAccount) => (c: IgComment): NetComment => {
  const username = c.username ?? c.from?.username;
  const mine = !!username && `@${username}` === acc.name;
  return {
    id: c.id, author: username ? `@${username}` : "Pessoa no Instagram", text: c.text ?? "", createdAt: new Date(c.timestamp),
    // Comentário da própria conta aparece sempre: o Instagram ignora o pedido de ocultar.
    mine, hidden: !!c.hidden, canHide: !mine, canDelete: true, replies: (c.replies?.data ?? []).map(igComment(acc)),
  };
};
const instagram: CommentsClient = {
  async list(acc, postId) {
    const fields = "id,text,username,timestamp,hidden,from";
    const r = await jfetch(`${GRAPH}/${postId}/comments?${form({
      fields: `${fields},replies.limit(${PAGE}){${fields}}`, limit: PAGE, access_token: acc.accessToken })}`);
    return (r.data ?? []).map(igComment(acc));
  },
  async create(acc, postId, text) { await post(`${GRAPH}/${postId}/comments`, { message: text, access_token: acc.accessToken }); },
  async reply(acc, _postId, to, text) { await post(`${GRAPH}/${to.id}/replies`, { message: text, access_token: acc.accessToken }); },
  async hide(acc, c, hidden) { await post(`${GRAPH}/${c.id}`, { hide: String(hidden), access_token: acc.accessToken }); },
  async remove(acc, c) { await jfetch(`${GRAPH}/${c.id}?${form({ access_token: acc.accessToken })}`, { method: "DELETE" }); },
};

// ---------- Threads (threads_read_replies + threads_manage_replies) ----------
const TH = `${THREADS_GRAPH}/v1.0`;
type ThReply = { id: string; text?: string; username?: string; timestamp: string; hide_status?: string; is_reply_owned_by_me?: boolean; replied_to?: { id: string } };
async function threadsReply(acc: ConnectedAccount, replyTo: string, text: string) {
  const c = await post(`${TH}/${acc.externalId}/threads`, { media_type: "TEXT", text, reply_to_id: replyTo, access_token: acc.accessToken });
  for (let i = 0; ; i++) { // texto fica pronto em segundos
    const s = await jfetch(`${TH}/${c.id}?${form({ fields: "status,error_message", access_token: acc.accessToken })}`);
    if (s.status === "FINISHED") break;
    if (s.status === "ERROR" || s.status === "EXPIRED") throw new Error(`Threads recusou o comentário: ${s.error_message || s.status}`);
    if (i >= 20) throw new Error("O Threads demorou demais para processar o comentário.");
    await sleep(2000);
  }
  await post(`${TH}/${acc.externalId}/threads_publish`, { creation_id: c.id, access_token: acc.accessToken });
}
const threads: CommentsClient = {
  // A conversa vem numa lista só; as respostas de respostas entram embaixo do primeiro comentário.
  async list(acc, postId) {
    const all: ThReply[] = [];
    let after: string | undefined;
    for (let page = 0; page < 4; page++) {
      const r = await jfetch(`${TH}/${postId}/conversation?${form({
        fields: "id,text,username,timestamp,hide_status,is_reply_owned_by_me,replied_to", ...(after ? { after } : {}), access_token: acc.accessToken })}`);
      all.push(...(r.data ?? []));
      after = r.paging?.cursors?.after;
      if (!after || !r.data?.length) break;
    }
    const parentOf = new Map(all.map((r) => [r.id, r.replied_to?.id]));
    const isTop = (id: string) => { const p = parentOf.get(id); return !p || p === postId || !parentOf.has(p); };
    const top = new Map<string, NetComment>();
    const toComment = (r: ThReply, isRoot: boolean): NetComment => ({
      id: r.id, author: r.username ? `@${r.username}` : "Pessoa no Threads", text: r.text ?? "", createdAt: new Date(r.timestamp),
      mine: !!r.is_reply_owned_by_me, hidden: r.hide_status === "HIDDEN",
      canHide: isRoot && !r.is_reply_owned_by_me, canDelete: false, replies: [],
    });
    for (const r of all) if (isTop(r.id)) top.set(r.id, toComment(r, true));
    for (const r of all) {
      if (top.has(r.id)) continue;
      let id = r.id;
      for (let i = 0; i < all.length && !isTop(id); i++) id = parentOf.get(id)!;
      top.get(id)?.replies.push(toComment(r, false));
    }
    return [...top.values()];
  },
  create: (acc, postId, text) => threadsReply(acc, postId, text),
  reply: (acc, _postId, to, text) => threadsReply(acc, to.id, text),
  async hide(acc, c, hidden) { await post(`${TH}/${c.id}/manage_reply`, { hide: String(hidden), access_token: acc.accessToken }); },
};

// ---------- YouTube (youtube.force-ssl) ----------
// Cota do projeto: 1 unidade por leitura e 50 por comentário, resposta, ocultar ou excluir (10.000 por dia, somando os clientes).
const YT = "https://www.googleapis.com/youtube/v3";
type YtComment = { id: string; snippet: { textDisplay?: string; authorDisplayName?: string; authorChannelId?: { value: string }; publishedAt: string } };
type YtThread = { snippet: { topLevelComment: YtComment }; replies?: { comments: YtComment[] } };
const ytComment = (acc: ConnectedAccount, c: YtComment, hidden: boolean, replies: YtComment[] = []): NetComment => {
  const mine = c.snippet.authorChannelId?.value === acc.externalId;
  return {
    id: c.id, author: c.snippet.authorDisplayName || "Pessoa no YouTube", text: c.snippet.textDisplay ?? "", createdAt: new Date(c.snippet.publishedAt),
    mine, hidden, canHide: !mine, canDelete: true, replies: replies.map((r) => ytComment(acc, r, false)),
  };
};
const youtube: CommentsClient = {
  // Ocultar = segurar para análise. Os segurados vêm numa consulta separada.
  async list(acc, postId) {
    const read = async (moderationStatus: "published" | "heldForReview") => {
      const r = await jfetch(`${YT}/commentThreads?${form({
        part: "snippet,replies", videoId: postId, order: "time", maxResults: PAGE, textFormat: "plainText", moderationStatus })}`, { headers: bearer(acc) });
      return ((r.items ?? []) as YtThread[]).map((t) =>
        ytComment(acc, t.snippet.topLevelComment, moderationStatus === "heldForReview", t.replies?.comments));
    };
    return (await Promise.all([read("published"), read("heldForReview")])).flat();
  },
  async create(acc, postId, text) {
    await jfetch(`${YT}/commentThreads?part=snippet`, json(acc, { snippet: { videoId: postId, topLevelComment: { snippet: { textOriginal: text } } } }));
  },
  async reply(acc, _postId, to, text) {
    await jfetch(`${YT}/comments?part=snippet`, json(acc, { snippet: { parentId: to.id, textOriginal: text } }));
  },
  async hide(acc, c, hidden) {
    await jfetch(`${YT}/comments/setModerationStatus?${form({ id: c.id, moderationStatus: hidden ? "heldForReview" : "published" })}`, { method: "POST", headers: bearer(acc) });
  },
  // Só o autor apaga de verdade; o de outra pessoa é rejeitado (some do vídeo e não volta).
  async remove(acc, c) {
    if (c.mine) await jfetch(`${YT}/comments?${form({ id: c.id })}`, { method: "DELETE", headers: bearer(acc) });
    else await jfetch(`${YT}/comments/setModerationStatus?${form({ id: c.id, moderationStatus: "rejected" })}`, { method: "POST", headers: bearer(acc) });
  },
};

// ---------- Bluesky (sem permissão extra) ----------
const BSKY_PUBLIC = "https://public.api.bsky.app/xrpc";
const pds = (acc: ConnectedAccount) => `${(acc.serviceUrl || BLUESKY_ENTRYWAY).replace(/\/+$/, "")}/xrpc`;
const rkey = (uri: string) => uri.split("/").pop()!;
type BskyNode = { post?: { uri: string; cid: string; author: { did: string; handle: string }; record?: { text?: string; createdAt?: string }; indexedAt: string }; replies?: BskyNode[] };
// Respostas de respostas ficam todas embaixo do primeiro comentário, em ordem.
const flatten = (nodes: BskyNode[] = []): BskyNode[] => nodes.flatMap((n) => (n.post ? [n, ...flatten(n.replies)] : []));
const bskyComment = (acc: ConnectedAccount, n: BskyNode, replies: BskyNode[] = []): NetComment => {
  const p = n.post!, mine = p.author.did === acc.externalId;
  return {
    id: p.uri, cid: p.cid, author: `@${p.author.handle}`, text: p.record?.text ?? "", createdAt: new Date(p.record?.createdAt ?? p.indexedAt),
    mine, hidden: false, canHide: false, canDelete: mine, replies: replies.map((r) => bskyComment(acc, r)),
  };
};
async function bskyReply(acc: ConnectedAccount, postUri: string, parent: { uri: string; cid: string } | null, text: string) {
  // O post é da própria conta: a versão (cid) vem direto do servidor dela, sem esperar a rede indexar.
  const root = await jfetch(`${pds(acc)}/com.atproto.repo.getRecord?${form({ repo: acc.externalId, collection: "app.bsky.feed.post", rkey: rkey(postUri) })}`, { headers: bearer(acc) });
  const rootRef = { uri: postUri, cid: root.cid };
  const facets = buildFacets(text);
  await jfetch(`${pds(acc)}/com.atproto.repo.createRecord`, json(acc, { repo: acc.externalId, collection: "app.bsky.feed.post", record: {
    $type: "app.bsky.feed.post", text, createdAt: new Date().toISOString(), langs: ["pt"],
    reply: { root: rootRef, parent: parent ?? rootRef }, ...(facets.length ? { facets } : {}) } }));
}
const bluesky: CommentsClient = {
  async list(acc, postId) {
    const r = await jfetch(`${BSKY_PUBLIC}/app.bsky.feed.getPostThread?${form({ uri: postId, depth: "6", parentHeight: "0" })}`);
    return ((r.thread?.replies ?? []) as BskyNode[]).filter((n) => n.post).map((n) => bskyComment(acc, n, flatten(n.replies)));
  },
  create: (acc, postId, text) => bskyReply(acc, postId, null, text),
  reply: (acc, postId, to, text) => bskyReply(acc, postId, { uri: to.id, cid: to.cid! }, text),
  async remove(acc, c) {
    await jfetch(`${pds(acc)}/com.atproto.repo.deleteRecord`, json(acc, { repo: acc.externalId, collection: "app.bsky.feed.post", rkey: rkey(c.id) }));
  },
};

const CLIENTS: Partial<Record<Platform, CommentsClient>> = { FACEBOOK: facebook, INSTAGRAM: instagram, THREADS: threads, YOUTUBE: youtube, BLUESKY: bluesky };
export const commentsClient = (platform: Platform) => CLIENTS[platform] ?? null;
