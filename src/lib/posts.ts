// Regras das publicações agendadas: criar, cancelar, reagendar e tentar de novo.
// Toda função recebe o workspace para garantir que um cliente nunca mexe no post de outro.
import { APPROVAL_MIN_MINUTES, APPROVAL_WAITING_MESSAGE, companyNeedsApproval, isWaitingApproval, requestApproval } from "./approvals";
import { checkCommentText } from "./comments";
import { acceptsFirstComment } from "./comments/shared";
import { db } from "./db";
import { assertAccountsInPlan, assertActivePlan, assertCanSchedule, LimitError } from "./limits";
import { EXPIRED_MEDIA_MESSAGE, releaseMedia } from "./media";
import { enqueuePost, removePostJob } from "./queue";
import type { MetaFormat, PublishOptions } from "./social/types";
import { allowedFormats } from "./social/formats";
import { ACTIVE_PLATFORMS } from "./features";
import type { Platform } from "@/generated/prisma/enums";
import { assertXCredits } from "./x-credits";
import { BLUESKY_MAX_CHARS, graphemeLength } from "./social/bluesky";
import { THREADS_MAX_CHARS } from "./social/threads";
import { PINTEREST_DESCRIPTION_MAX, pinterestSandbox } from "./social/pinterest";

export class PostError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PostError";
  }
}

export type CreatePostInput = {
  companyId: string;
  createdById: string;
  caption: string;
  mediaId: string;
  scheduledAt: Date; // no passado ou agora = publicar já
  accountIds: string[];
  captionOverrides?: Record<string, string>;
  options?: PublishOptions;
  // Formato escolhido para o Facebook e o Instagram (padrão: feed; vídeo no Instagram = Reels).
  formats?: Partial<Record<"FACEBOOK" | "INSTAGRAM", MetaFormat>>;
  firstComment?: FirstCommentInput;
  // Pedido pela API ou pelo MCP: os destinos do TikTok esperam a confirmação da pessoa no painel.
  confirmTikTok?: boolean;
  // Registro de uso da API (ApiPost) que pediu o post: ligado na mesma transação, para nunca publicar duas vezes.
  apiPostId?: string;
};

// Primeiro comentário automático: o texto e as redes em que quem criou o post pode usar a função.
export type FirstCommentInput = { text: string; platforms: Platform[] };

// Texto do primeiro comentário para uma conta, ou null se ela não recebe (rede sem a função ou Story).
function firstCommentFor(a: { platform: Platform; name: string }, input: FirstCommentInput, format?: MetaFormat) {
  if (!input.text.trim() || !acceptsFirstComment(a.platform, input.platforms, format)) return null;
  try {
    return checkCommentText(a.platform, input.text);
  } catch (e) {
    throw new PostError(`Primeiro comentário (${a.name}): ${(e as Error).message}`);
  }
}

// Limite de caracteres de cada rede (melhor avisar agora do que falhar na hora marcada).
function assertCaptionFits(a: { platform: string; name: string }, text: string) {
  if (a.platform === "X" && text.length > 280) throw new PostError(`O X aceita até 280 caracteres (${a.name}).`);
  if (a.platform === "BLUESKY" && graphemeLength(text) > BLUESKY_MAX_CHARS)
    throw new PostError(`O Bluesky aceita até ${BLUESKY_MAX_CHARS} caracteres (${a.name}).`);
  if (a.platform === "THREADS" && [...text].length > THREADS_MAX_CHARS)
    throw new PostError(`O Threads aceita até ${THREADS_MAX_CHARS} caracteres (${a.name}).`);
  if (a.platform === "PINTEREST" && [...text].length > PINTEREST_DESCRIPTION_MAX)
    throw new PostError(`O Pinterest aceita até ${PINTEREST_DESCRIPTION_MAX} caracteres (${a.name}).`);
}

export async function createPost(workspaceId: string, input: CreatePostInput) {
  await assertCanSchedule(workspaceId);
  const caption = input.caption.trim();
  if (!caption) throw new PostError("Escreva a legenda.");
  if (input.accountIds.length === 0) throw new PostError("Escolha pelo menos uma conta.");
  if (Number.isNaN(input.scheduledAt.getTime())) throw new PostError("Data inválida.");

  const company = await db.company.findFirst({ where: { id: input.companyId, workspaceId } });
  if (!company) throw new PostError("Empresa não encontrada.");
  // Empresa com aprovação do cliente (plano Agência): precisa de aprovador e de tempo para ele ver.
  const approval = await companyNeedsApproval(company.id);
  if (approval && !approval.approvers) throw new PostError("Esta empresa pede aprovação, mas não tem aprovador. Cadastre um na tela Empresas.");
  if (approval && input.scheduledAt.getTime() < Date.now() + APPROVAL_MIN_MINUTES * 60_000)
    throw new PostError(`Esta empresa pede aprovação do cliente antes de publicar: agende para daqui a pelo menos ${APPROVAL_MIN_MINUTES} minutos.`);
  const media = await db.media.findFirst({ where: { id: input.mediaId, workspaceId } });
  if (!media) throw new PostError("Arquivo não encontrado. Envie de novo.");
  const accounts = await db.socialAccount.findMany({
    where: { id: { in: input.accountIds }, companyId: company.id, platform: { in: ACTIVE_PLATFORMS } },
  });
  if (accounts.length !== new Set(input.accountIds).size) throw new PostError("Conta inválida para esta empresa.");
  await assertAccountsInPlan(workspaceId, accounts);

  // Validações por rede antes de agendar (melhor avisar agora do que falhar na hora marcada).
  for (const a of accounts) {
    assertCaptionFits(a, input.captionOverrides?.[a.id]?.trim() || caption);
    if (a.platform === "PINTEREST") {
      if (media.kind === "VIDEO" && pinterestSandbox())
        throw new PostError(`O Pinterest ainda está em modo de teste e não aceita vídeo (${a.name}).`);
      if (media.mime === "video/webm") throw new PostError(`O Pinterest não aceita vídeo WEBM; use MP4 ou MOV (${a.name}).`);
      if (!a.destinationId) throw new PostError(`Escolha a pasta do Pinterest na tela Contas (${a.name}).`);
    }
    if (a.platform === "YOUTUBE" && media.kind !== "VIDEO") throw new PostError(`O YouTube só aceita vídeo (${a.name}).`);
    if (a.platform === "FACEBOOK" || a.platform === "INSTAGRAM") {
      const f = input.formats?.[a.platform];
      if (f && !allowedFormats(a.platform, media.kind).includes(f))
        throw new PostError(f === "REELS" ? `Reels só aceita vídeo (${a.name}).` : `Formato inválido para ${a.name}.`);
    }
    if (a.platform === "TIKTOK" && media.kind === "IMAGE" && media.mime !== "image/jpeg")
      throw new PostError("O TikTok só aceita fotos em JPEG.");
  }
  await assertXCredits(workspaceId, accounts.filter((a) => a.platform === "X").map((a) => input.captionOverrides?.[a.id]?.trim() || caption));
  // A tela obriga a escolher a privacidade do TikTok; sem ela (ex.: chamadas internas), o publicador usa SELF_ONLY.
  if (input.options?.tiktok?.brandedContent && (input.options.tiktokPrivacy ?? "SELF_ONLY") === "SELF_ONLY"
    && accounts.some((a) => a.platform === "TIKTOK"))
    throw new PostError("Conteúdo de marca no TikTok não pode ser privado (Só eu).");
  const tiktokOptions = input.options?.tiktokPrivacy
    ? { tiktokPrivacy: input.options.tiktokPrivacy, ...(input.options.tiktok ? { tiktok: input.options.tiktok } : {}) }
    : undefined;

  const firstComments = new Map(accounts.map((a) => [a.id, input.firstComment
    ? firstCommentFor(a, input.firstComment, input.formats?.[a.platform as "FACEBOOK" | "INSTAGRAM"]) : null]));

  const post = await db.$transaction(async (tx) => {
    const created = await tx.post.create({ data: {
      companyId: company.id,
      createdById: input.createdById,
      caption,
      mediaId: media.id,
      scheduledAt: input.scheduledAt,
      targets: {
        create: accounts.map((a) => ({
          socialAccountId: a.id,
          captionOverride: input.captionOverrides?.[a.id]?.trim() || null,
          firstComment: firstComments.get(a.id),
          needsConfirmation: !!input.confirmTikTok && a.platform === "TIKTOK",
          options: a.platform === "TIKTOK" ? tiktokOptions
            : (a.platform === "FACEBOOK" || a.platform === "INSTAGRAM") && input.formats?.[a.platform]
              ? { format: input.formats[a.platform] } : undefined,
        })),
      },
    } });
    if (input.apiPostId) await tx.apiPost.update({ where: { id: input.apiPostId }, data: { postId: created.id } });
    return created;
  });
  await enqueuePost(post.id, post.scheduledAt);
  if (approval) await requestApproval(post.id);
  return post;
}

async function findPost(workspaceId: string, postId: string) {
  const post = await db.post.findFirst({ where: { id: postId, company: { workspaceId } }, include: { targets: true, media: { select: { expiredAt: true } } } });
  if (!post) throw new PostError("Publicação não encontrada.");
  return post;
}

// Cancela uma publicação que ainda não saiu (nenhuma rede publicou). Apaga a mídia se ninguém mais usa.
export async function cancelPost(workspaceId: string, postId: string) {
  const post = await findPost(workspaceId, postId);
  if (post.status === "PUBLISHING") throw new PostError("Esta publicação está sendo enviada agora.");
  if (post.targets.some((t) => t.status === "PUBLISHED"))
    throw new PostError("Já saiu em alguma rede; não dá para cancelar.");
  await removePostJob(post.id);
  await db.post.delete({ where: { id: post.id } });
  await releaseMedia(post.mediaId);
}

// Muda a data de uma publicação agendada.
export async function reschedulePost(workspaceId: string, postId: string, scheduledAt: Date) {
  if (Number.isNaN(scheduledAt.getTime())) throw new PostError("Data inválida.");
  await assertActivePlan(workspaceId);
  const post = await findPost(workspaceId, postId);
  if (post.status !== "SCHEDULED") throw new PostError("Só dá para reagendar publicações que ainda não saíram.");
  await db.post.update({ where: { id: post.id }, data: { scheduledAt } });
  await enqueuePost(post.id, scheduledAt);
}

// Troca a legenda principal de uma publicação que ainda não saiu (legendas próprias por rede ficam).
// automated: mudança pela API ou pelo MCP; o TikTok que usa este texto precisa ser confirmado de novo.
// firstComment: troca também o primeiro comentário (texto vazio tira); sem ele, fica como está.
export async function updatePostCaption(workspaceId: string, postId: string, rawCaption: string, firstComment?: FirstCommentInput, automated = false) {
  const caption = rawCaption.trim();
  if (!caption) throw new PostError("Escreva a legenda.");
  await assertActivePlan(workspaceId);
  const post = await db.post.findFirst({
    where: { id: postId, company: { workspaceId } },
    include: { targets: { include: { socialAccount: { select: { platform: true, name: true } } } } },
  });
  if (!post) throw new PostError("Publicação não encontrada.");
  if (post.status !== "SCHEDULED") throw new PostError("Só dá para editar publicações que ainda não saíram.");
  for (const t of post.targets) if (!t.captionOverride) assertCaptionFits(t.socialAccount, caption);
  await assertXCredits(workspaceId, post.targets.filter((t) => t.socialAccount.platform === "X").map((t) => t.captionOverride ?? caption), post.id);
  const comments = firstComment ? post.targets
    .filter((t) => firstComment.platforms.includes(t.socialAccount.platform))
    .map((t) => ({ id: t.id, before: t.firstComment, after: firstCommentFor(t.socialAccount, firstComment, (t.options as PublishOptions | null)?.format) }))
    .filter((c) => c.before !== c.after) : [];
  // Só troca se continuar agendada (o worker pode ter começado a publicar neste meio-tempo).
  await db.$transaction(async (tx) => {
    const { count } = await tx.post.updateMany({ where: { id: post.id, status: "SCHEDULED" }, data: { caption } });
    if (!count) throw new PostError("Esta publicação começou a ser enviada; não dá mais para editar.");
    if (automated && caption !== post.caption)
      await tx.postTarget.updateMany({
        where: { postId: post.id, status: { not: "PUBLISHED" }, captionOverride: null, socialAccount: { platform: "TIKTOK" } }, data: { needsConfirmation: true },
      });
  });
  for (const c of comments) await db.postTarget.update({ where: { id: c.id }, data: { firstComment: c.after } });
  // Legenda ou comentário mudou: o cliente precisa aprovar de novo.
  if (post.approvalStatus !== "NONE" && (caption !== post.caption || comments.length)) await requestApproval(post.id);
}

// Tenta publicar de novo os destinos com erro (todos, ou só um). Os já publicados não são refeitos.
// at: nova data (post retido por falta de aprovação, aprovado depois); sem data = agora, ou a hora marcada se ele foi retido antes dela.
export async function retryPost(workspaceId: string, postId: string, targetId?: string, at?: Date) {
  await assertActivePlan(workspaceId);
  const post = await findPost(workspaceId, postId);
  if (post.status === "PUBLISHING") throw new PostError("Esta publicação está sendo enviada agora.");
  if (isWaitingApproval(post.approvalStatus)) throw new PostError(APPROVAL_WAITING_MESSAGE);
  if (at && Number.isNaN(at.getTime())) throw new PostError("Data inválida.");
  if (post.status !== "SCHEDULED") await assertCanSchedule(workspaceId);
  // Retido antes da hora (acima do limite do Grátis): nada foi tentado ainda, então sai na data marcada.
  const date = at ?? (post.targets.every((t) => t.attempts === 0) ? post.scheduledAt : new Date());
  const when = date > new Date() ? date : new Date();
  const failed = post.targets.filter((t) => t.status === "FAILED" && (!targetId || t.id === targetId));
  if (failed.length === 0) throw new PostError("Não há nada com erro para tentar de novo.");
  if (failed.every((t) => t.needsConfirmation)) throw new PostError("O post do TikTok precisa ser confirmado no painel, em Confirmar posts.");
  if (post.media.expiredAt) throw new PostError(EXPIRED_MEDIA_MESSAGE);
  try {
    await removePostJob(post.id);
  } catch (e) {
    throw new PostError((e as Error).message);
  }
  // Destinos que não serão refeitos agora continuam como estão (publicado ou com erro).
  await db.$transaction([
    db.postTarget.updateMany({ where: { id: { in: failed.map((t) => t.id) }, needsConfirmation: false }, data: { status: "PENDING", error: null } }),
    db.post.update({ where: { id: post.id }, data: { status: "SCHEDULED", scheduledAt: when } }),
  ]);
  await enqueuePost(post.id, when);
}

export { LimitError };
