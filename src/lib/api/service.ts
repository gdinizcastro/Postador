// O que a API faz. Usa as mesmas regras do painel (posts.ts, companies.ts, media.ts) e sempre filtra
// pela conta e, se a chave for de uma empresa só, por ela.
import crypto from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
import type { Platform, PostStatus } from "@/generated/prisma/enums";
import { db } from "../db";
import { ACTIVE_PLATFORMS } from "../features";
import { PLATFORM_LABEL } from "../format";
import { countOpenPosts, LimitError } from "../limits";
import { MEDIA_TYPES, saveUpload } from "../media";
import { downloadToMedia } from "../mcp/remote-media";
import { limitsOf, PLAN_SELECT } from "../plans";
import { confirmUrl } from "../confirmations";
import { cancelPost, createPost, reschedulePost, retryPost, updatePostCaption } from "../posts";
import { enqueuePost } from "../queue";
import { withinLimit } from "../rate-limit";
import type { MetaFormat } from "../social/types";
import { parseWhen } from "../when";
import { ApiError, invalid, notFound } from "./errors";
import type { ApiContext } from "./handler";
import { apiPostsThisMonth } from "./keys";
import { API_PLATFORMS } from "./shared";

const visible = API_PLATFORMS.filter((p) => ACTIVE_PLATFORMS.includes(p));
const companyFilter = (ctx: ApiContext): Prisma.CompanyWhereInput => ({ workspaceId: ctx.workspaceId, ...(ctx.companyId ? { id: ctx.companyId } : {}) });
const networkName = (p: Platform) => p.toLowerCase();

// ---------- conta ----------

export async function accountInfo(ctx: ApiContext) {
  const [ws, used, scheduled] = await Promise.all([
    db.workspace.findUniqueOrThrow({ where: { id: ctx.workspaceId }, select: PLAN_SELECT }),
    apiPostsThisMonth(ctx.workspaceId),
    countOpenPosts(ctx.workspaceId),
  ]);
  const { maxScheduledAtOnce } = limitsOf(ws);
  return {
    plan: limitsOf(ws).label,
    read_only: ctx.readOnly,
    company_id: ctx.companyId,
    posts_this_month: { used, limit: ctx.limits.postsPerMonth },
    // Agendados agora, pelo painel e pela API (limit null = sem limite).
    scheduled_now: { used: scheduled, limit: Number.isFinite(maxScheduledAtOnce) ? maxScheduledAtOnce : null },
    requests_per_minute: ctx.limits.requestsPerMinute,
    max_upload_mb: limitsOf(ws).maxUploadMB,
    networks: visible.map(networkName),
  };
}

export async function companies(ctx: ApiContext) {
  const rows = await db.company.findMany({ where: companyFilter(ctx), orderBy: { createdAt: "asc" }, select: { id: true, name: true, approvalEnabled: true } });
  return rows.map((c) => ({ id: c.id, name: c.name, requires_approval: c.approvalEnabled }));
}

export async function companyAccounts(ctx: ApiContext, companyId: string) {
  const company = await db.company.findFirst({ where: { AND: [companyFilter(ctx), { id: companyId }] }, select: { id: true } });
  if (!company) throw notFound("Esta empresa");
  const rows = await db.socialAccount.findMany({
    where: { companyId, platform: { in: visible } },
    orderBy: [{ platform: "asc" }, { name: "asc" }],
    select: { id: true, platform: true, name: true, needsReconnect: true },
  });
  return rows.map((a) => ({ id: a.id, network: networkName(a.platform), name: a.name, needs_reconnect: a.needsReconnect }));
}

// ---------- mídia ----------

async function maxUploadBytes(ctx: ApiContext) {
  if (!(await withinLimit(`api-midia:${ctx.workspaceId}`, ctx.limits.mediaPerDay, 86_400)))
    throw new ApiError(429, "media_limit", `Limite de ${ctx.limits.mediaPerDay} arquivos por dia pela API.`, { "retry-after": "3600" });
  const ws = await db.workspace.findUniqueOrThrow({ where: { id: ctx.workspaceId }, select: PLAN_SELECT });
  return limitsOf(ws).maxUploadMB * 1024 * 1024;
}

const mediaOut = (m: { id: string; kind: "IMAGE" | "VIDEO"; mime: string; size: number }) =>
  ({ id: m.id, type: m.kind === "VIDEO" ? "video" : "image", mime: m.mime, size: m.size });

export async function mediaFromUrl(ctx: ApiContext, url: string) {
  const maxBytes = await maxUploadBytes(ctx);
  try {
    return mediaOut(await downloadToMedia({ workspaceId: ctx.workspaceId, url, maxBytes }));
  } catch (e) {
    // Falha de rede no servidor do cliente (endereço que não existe, conexão recusada...): não é erro nosso.
    if (e instanceof Error && !(e instanceof LimitError) && /^(E[A-Z_]+|ERR_TLS.*|CERT_.*|DEPTH_ZERO.*|UNABLE_TO.*)$/.test(String((e as NodeJS.ErrnoException).code)) &&
      !["ENOSPC", "EACCES", "ENOENT"].includes(String((e as NodeJS.ErrnoException).code)))
      throw new ApiError(422, "download_failed", "Não foi possível baixar o arquivo desse link.");
    throw e;
  }
}

export async function mediaFromBody(ctx: ApiContext, req: Request) {
  const mime = (req.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (!MEDIA_TYPES[mime])
    throw new ApiError(415, "unsupported_media", `Envie {"url": "…"} em JSON ou o arquivo no corpo, com Content-Type ${Object.keys(MEDIA_TYPES).join(", ")}.`);
  if (!req.body) throw invalid("Arquivo vazio.");
  const maxBytes = await maxUploadBytes(ctx);
  if (Number(req.headers.get("content-length") || 0) > maxBytes)
    throw new ApiError(413, "too_large", `Arquivo maior que o limite do plano (${Math.round(maxBytes / 1024 / 1024)} MB).`);
  return mediaOut(await saveUpload({ workspaceId: ctx.workspaceId, mime, body: req.body, maxBytes }));
}

// ---------- publicações ----------

const STATUS_OUT: Record<PostStatus, string> = { SCHEDULED: "scheduled", PUBLISHING: "publishing", DONE: "published", PARTIAL: "partial", FAILED: "failed" };
export const STATUS_IN = Object.fromEntries(Object.entries(STATUS_OUT).map(([k, v]) => [v, k])) as Record<string, PostStatus>;

const postInclude = {
  company: { select: { id: true, name: true } },
  media: { select: { kind: true } },
  targets: { where: { socialAccount: { platform: { in: visible } } }, include: { socialAccount: { select: { id: true, platform: true, name: true } } } },
} satisfies Prisma.PostInclude;

type PostRow = Prisma.PostGetPayload<{ include: typeof postInclude }>;
const waitsConfirmation = (t: PostRow["targets"][number]) => t.needsConfirmation && t.status !== "PUBLISHED";

const postOut = (p: PostRow) => ({
  id: p.id,
  company: p.company,
  // Só falta a pessoa confirmar o TikTok no painel: não é um erro.
  status: p.status === "FAILED" && p.targets.every(waitsConfirmation) ? "awaiting_confirmation" : STATUS_OUT[p.status],
  approval: p.approvalStatus.toLowerCase(),
  caption: p.caption,
  media_type: p.media.kind === "VIDEO" ? "video" : "image",
  scheduled_at: p.scheduledAt.toISOString(),
  created_at: p.createdAt.toISOString(),
  // TikTok: link para a pessoa ver a prévia e confirmar (null = nada a confirmar).
  confirm_url: p.targets.some(waitsConfirmation) ? confirmUrl(p.id) : null,
  targets: p.targets.map((t) => ({
    account_id: t.socialAccount.id,
    network: networkName(t.socialAccount.platform),
    account: t.socialAccount.name,
    status: waitsConfirmation(t) ? "awaiting_confirmation" : t.status.toLowerCase(),
    url: t.url,
    error: waitsConfirmation(t) ? null : t.error,
    caption: t.captionOverride,
    format: (t.options as { format?: string } | null)?.format?.toLowerCase() ?? null,
  })),
});

// Post que a chave pode ver: da conta (e da empresa da chave) e com pelo menos uma rede aberta na API.
const postWhere = (ctx: ApiContext): Prisma.PostWhereInput =>
  ({ company: companyFilter(ctx), targets: { some: { socialAccount: { platform: { in: visible } } } } });

export async function getPost(ctx: ApiContext, id: string) {
  const p = await db.post.findFirst({ where: { AND: [postWhere(ctx), { id }] }, include: postInclude });
  if (!p) throw notFound("Esta publicação");
  return postOut(p);
}

export type ListInput = { companyId?: string; status?: PostStatus; from?: string; to?: string; limit: number; cursor?: string };

export async function listPosts(ctx: ApiContext, q: ListInput) {
  // O cursor é o id do último post da página anterior; precisa ser um post que a chave pode ver.
  if (q.cursor && !(await db.post.findFirst({ where: { AND: [postWhere(ctx), { id: q.cursor }] }, select: { id: true } })))
    throw invalid("cursor inválido.");
  const rows = await db.post.findMany({
    where: { AND: [postWhere(ctx), {
      ...(q.companyId ? { companyId: q.companyId } : {}),
      ...(q.status ? { status: q.status } : {}),
      ...(q.from || q.to ? { scheduledAt: { ...(q.from ? { gte: parseWhen(q.from) } : {}), ...(q.to ? { lte: parseWhen(q.to) } : {}) } } : {}),
    }] },
    orderBy: [{ scheduledAt: "desc" }, { id: "desc" }],
    take: q.limit + 1,
    ...(q.cursor ? { cursor: { id: q.cursor }, skip: 1 } : {}),
    include: postInclude,
  });
  const page = rows.slice(0, q.limit);
  return { data: page.map(postOut), next_cursor: rows.length > q.limit ? page.at(-1)!.id : null };
}

export type CreateInput = {
  company_id: string;
  media_id: string;
  caption: string;
  account_ids: string[];
  scheduled_at?: string;
  captions?: Record<string, string>;
  facebook_format?: "feed" | "reels" | "story";
  instagram_format?: "feed" | "reels" | "story";
};

// Data no passado publicaria na hora sem querer; a folga cobre relógios um pouco errados.
const PAST_TOLERANCE_MS = 5 * 60_000;
function futureDate(raw?: string) {
  if (raw === undefined) return new Date();
  const d = parseWhen(raw);
  if (d.getTime() < Date.now() - PAST_TOLERANCE_MS)
    throw invalid("scheduled_at está no passado. Para publicar agora, não envie esse campo.");
  return d;
}

const RESERVATION_MINUTES = 5;

export async function createApiPost(ctx: ApiContext, input: CreateInput, raw: string, idempotencyKey: string | null) {
  const requestHash = crypto.createHash("sha256").update(raw).digest("hex");
  const replay = idempotencyKey ? await previousResult(ctx, idempotencyKey, requestHash) : null;
  if (replay) return { created: false, post: replay };

  const scheduledAt = futureDate(input.scheduled_at);
  if (!(await db.company.findFirst({ where: { AND: [companyFilter(ctx), { id: input.company_id }] }, select: { id: true } })))
    throw notFound("Esta empresa");
  const accounts = await db.socialAccount.findMany({ where: { id: { in: input.account_ids }, companyId: input.company_id }, select: { platform: true } });
  const blocked = accounts.find((a) => !visible.includes(a.platform));
  if (blocked) throw new ApiError(422, "network_unavailable", `${PLATFORM_LABEL[blocked.platform]} não está disponível pela API. Publique nessa rede pelo painel.`);

  const use = await reserve(ctx, idempotencyKey, requestHash);
  let post;
  try {
    post = await createPost(ctx.workspaceId, {
      companyId: input.company_id, createdById: ctx.userId, caption: input.caption, mediaId: input.media_id, scheduledAt,
      accountIds: input.account_ids, captionOverrides: input.captions, apiPostId: use.id, confirmTikTok: true,
      formats: {
        ...(input.facebook_format ? { FACEBOOK: input.facebook_format.toUpperCase() as MetaFormat } : {}),
        ...(input.instagram_format ? { INSTAGRAM: input.instagram_format.toUpperCase() as MetaFormat } : {}),
      },
    });
  } catch (e) {
    // Não chegou a criar o post: devolve o uso e libera a Idempotency-Key.
    await db.apiPost.deleteMany({ where: { id: use.id, postId: null } });
    throw e;
  }
  return { created: true, post: await getPost(ctx, post.id) };
}

// Mesmo pedido enviado de novo: devolve o post que já existe, em vez de publicar duas vezes.
async function previousResult(ctx: ApiContext, idempotencyKey: string, requestHash: string) {
  const use = await db.apiPost.findUnique({ where: { apiKeyId_idempotencyKey: { apiKeyId: ctx.keyId, idempotencyKey } } });
  if (!use) return null;
  if (use.requestHash !== requestHash)
    throw new ApiError(409, "idempotency_conflict", "Esta Idempotency-Key já foi usada com outro conteúdo. Use uma chave nova para cada post.");
  if (!use.postId) {
    // Reserva antiga sem post: o servidor caiu antes de criar (o post e o uso são gravados juntos).
    if (use.createdAt.getTime() < Date.now() - RESERVATION_MINUTES * 60_000) {
      await db.apiPost.deleteMany({ where: { id: use.id, postId: null } });
      return null;
    }
    throw new ApiError(409, "in_progress", "Este pedido ainda está sendo processado. Tente de novo em alguns segundos.", { "retry-after": "5" });
  }
  const post = await db.post.findUnique({ where: { id: use.postId }, select: { id: true, status: true, scheduledAt: true } });
  if (!post) throw new ApiError(409, "post_canceled", "O post criado com esta Idempotency-Key foi cancelado. Use uma chave nova.");
  // Se a fila falhou logo depois de gravar o post, põe de volta (com o job já na fila, só o substitui).
  if (post.status === "SCHEDULED") await enqueuePost(post.id, post.scheduledAt).catch(() => {});
  return getPost(ctx, post.id);
}

// Conta o post no mês antes de criar (pedidos em paralelo não passam do limite).
async function reserve(ctx: ApiContext, idempotencyKey: string | null, requestHash: string) {
  let use;
  try {
    use = await db.apiPost.create({ data: { workspaceId: ctx.workspaceId, apiKeyId: ctx.keyId, idempotencyKey, requestHash } });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")
      throw new ApiError(409, "in_progress", "Este pedido ainda está sendo processado. Tente de novo em alguns segundos.", { "retry-after": "5" });
    throw e;
  }
  if ((await apiPostsThisMonth(ctx.workspaceId)) > ctx.limits.postsPerMonth) {
    await db.apiPost.delete({ where: { id: use.id } });
    throw new ApiError(429, "monthly_limit", `Você usou os ${ctx.limits.postsPerMonth} posts do mês pela API. O limite renova no dia 1º, e o painel continua funcionando normalmente.`);
  }
  return use;
}

// Para alterar: a chave precisa ver o post, e ele não pode ter uma rede que está fora da API.
async function assertCanChange(ctx: ApiContext, id: string) {
  await getPost(ctx, id);
  const other = await db.postTarget.findFirst({
    where: { postId: id, socialAccount: { platform: { notIn: visible } } }, select: { socialAccount: { select: { platform: true } } },
  });
  if (other) throw new ApiError(422, "network_unavailable", `Este post também sai no ${PLATFORM_LABEL[other.socialAccount.platform]}, que não está disponível pela API. Altere pelo painel.`);
}

export async function updateApiPost(ctx: ApiContext, id: string, input: { caption?: string; scheduled_at?: string }) {
  await assertCanChange(ctx, id);
  const when = input.scheduled_at === undefined ? null : futureDate(input.scheduled_at);
  if (input.caption !== undefined) await updatePostCaption(ctx.workspaceId, id, input.caption, undefined, true);
  if (when) await reschedulePost(ctx.workspaceId, id, when);
  return getPost(ctx, id);
}

export async function cancelApiPost(ctx: ApiContext, id: string) {
  await assertCanChange(ctx, id);
  await cancelPost(ctx.workspaceId, id);
}

export async function retryApiPost(ctx: ApiContext, id: string) {
  await assertCanChange(ctx, id);
  await retryPost(ctx.workspaceId, id);
  return getPost(ctx, id);
}
