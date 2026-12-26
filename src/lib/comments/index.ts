// Regras dos comentários: quem pode mexer, mensagens de erro e o primeiro comentário automático.
import { db } from "../db";
import { PLATFORM_LABEL } from "../format";
import { isPermissionError } from "../insights/networks";
import { assertActivePlan, LimitError } from "../limits";
import { loadAccount } from "../social";
import { isAuthError, markNeedsReconnect, reconnectMessage } from "../social/reconnect";
import { commentsMode } from "./config";
import { commentsClient, type NetComment } from "./networks";
import { COMMENT_MAX, commentLength } from "./shared";
import type { Platform } from "@/generated/prisma/enums";
import type { Prisma } from "@/generated/prisma/client";

export class CommentError extends Error {}

// Troca o erro cru da rede por uma mensagem clara. final = tentar de novo não resolve.
async function explain(e: unknown, account: { id: string; platform: Platform }): Promise<{ message: string; final: boolean }> {
  const raw = (e as Error)?.message || "Erro desconhecido";
  if (e instanceof CommentError) return { message: raw, final: true };
  if (isAuthError(raw)) {
    await markNeedsReconnect(account.id);
    return { message: reconnectMessage(account.platform), final: true };
  }
  const net = PLATFORM_LABEL[account.platform];
  if (/quota/i.test(raw)) return { message: `O limite diário do ${net} foi atingido. Tente de novo amanhã.`, final: false };
  if (/disabled comments|comments ?disabled/i.test(raw)) return { message: `Os comentários deste post estão desativados no ${net}.`, final: true };
  // Post recém-publicado pode demorar a existir na API: vale tentar de novo.
  if (/does not exist|not ?found|could not be found/i.test(raw)) return { message: `O ${net} não encontrou este post. Ele pode ter sido apagado, ou a conta precisa ser reconectada.`, final: false };
  if (isPermissionError(e)) return { message: `Reconecte a conta do ${net} na tela Contas para liberar os comentários.`, final: true };
  return { message: raw.slice(0, 300), final: false };
}

export function checkCommentText(platform: Platform, raw: string) {
  const text = raw.trim();
  if (!text) throw new CommentError("Escreva o comentário.");
  const max = COMMENT_MAX[platform];
  if (!max) throw new CommentError(`O ${PLATFORM_LABEL[platform]} não aceita comentários pelo Postador.`);
  if (commentLength(platform, text) > max) throw new CommentError(`O ${PLATFORM_LABEL[platform]} aceita até ${max} caracteres por comentário.`);
  return text;
}

// ---------- Tela de comentários ----------

// Publicações do Postador que podem ter comentários, das mais novas para as mais antigas.
export function commentTargets(companyId: string, platforms: Platform[], take = 40) {
  return db.postTarget.findMany({
    where: { status: "PUBLISHED", externalPostId: { not: null }, post: { companyId }, socialAccount: { platform: { in: platforms } } },
    include: { socialAccount: true, metrics: { select: { comments: true } }, post: { select: { caption: true, media: { select: { kind: true, thumbName: true } } } } },
    orderBy: { publishedAt: "desc" },
    take,
  });
}
export type CommentTarget = Awaited<ReturnType<typeof commentTargets>>[number];

export async function loadComments(target: CommentTarget): Promise<{ comments: NetComment[]; error: string | null }> {
  try {
    const comments = await commentsClient(target.socialAccount.platform)!.list(await loadAccount(target.socialAccount), target.externalPostId!);
    return { comments, error: null };
  } catch (e) {
    return { comments: [], error: (await explain(e, target.socialAccount)).message };
  }
}

// Comentário de outra pessoa que a conta ainda não respondeu.
export const needsReply = (c: NetComment) => !c.mine && !c.hidden && !c.replies.some((r) => r.mine);

export type CommentAction = { kind: "reply"; text: string } | { kind: "hide" | "show" | "delete" };

// scope = filtro das empresas que a pessoa vê (companyWhere); platforms = redes liberadas para ela.
export async function actOnComment(scope: Prisma.CompanyWhereInput, platforms: Platform[], input: { targetId: string; commentId: string } & CommentAction) {
  const target = await db.postTarget.findFirst({
    where: { id: input.targetId, status: "PUBLISHED", externalPostId: { not: null }, post: { company: scope }, socialAccount: { platform: { in: platforms } } },
    include: { socialAccount: true, post: { select: { company: { select: { workspaceId: true } } } } },
  });
  if (!target) throw new CommentError("Publicação não encontrada.");
  const { socialAccount: sa } = target;
  try {
    await assertActivePlan(target.post.company.workspaceId);
    const text = input.kind === "reply" ? checkCommentText(sa.platform, input.text) : "";
    const acc = await loadAccount(sa);
    const client = commentsClient(sa.platform)!;
    // O id vem do navegador: só vale se for mesmo um comentário deste post. Sem isso, um id qualquer
    // (o de uma publicação, por exemplo) seria apagado com o token da conta.
    const top = await client.list(acc, target.externalPostId!);
    const comment = (input.kind === "reply" ? top : top.flatMap((c) => [c, ...c.replies])).find((c) => c.id === input.commentId);
    if (!comment) throw new CommentError("Comentário não encontrado. Ele pode ter sido apagado; atualize a página.");
    if (input.kind === "reply") return await client.reply(acc, target.externalPostId!, comment, text);
    if (input.kind === "delete") {
      if (!client.remove || !comment.canDelete) throw new CommentError(`O ${PLATFORM_LABEL[sa.platform]} não deixa excluir este comentário por aqui.`);
      return await client.remove(acc, comment);
    }
    if (!client.hide || !comment.canHide) throw new CommentError(`O ${PLATFORM_LABEL[sa.platform]} não deixa ocultar este comentário.`);
    return await client.hide(acc, comment, input.kind === "hide");
  } catch (e) {
    if (e instanceof LimitError) throw e;
    throw new CommentError((await explain(e, sa)).message);
  }
}

// ---------- Primeiro comentário automático ----------

const MINUTE = 60_000;
// Espera antes de cada nova tentativa. Depois da última, fica com erro e a pessoa pode tentar pela tela.
const RETRY_MINUTES = [1, 5, 15, 60];
// Enquanto um envio está em andamento, ninguém mais pega o mesmo comentário (evita comentar duas vezes).
const LEASE_MINUTES = 10;

// Envia os comentários automáticos que estão na vez. Roda logo depois de publicar e, para as novas
// tentativas, a cada minuto. Uma falha aqui nunca muda a situação da publicação, que já saiu.
export async function sendFirstComments(opts: { postId?: string; now?: Date } = {}) {
  const now = opts.now ?? new Date();
  const due = { firstCommentStatus: "PENDING" as const, firstCommentNextAt: { lte: now } };
  const targets = await db.postTarget.findMany({
    where: { ...due, status: "PUBLISHED", ...(opts.postId ? { postId: opts.postId } : {}) }, include: { socialAccount: true }, take: 50,
  });
  let sent = 0;
  await Promise.all(targets.map(async (t) => {
    const { count } = await db.postTarget.updateMany({ where: { id: t.id, ...due }, data: {
      firstCommentNextAt: new Date(now.getTime() + LEASE_MINUTES * MINUTE), firstCommentAttempts: { increment: 1 } } });
    if (!count) return;
    const { platform } = t.socialAccount;
    try {
      if (commentsMode(platform) === "off") throw new CommentError(`Os comentários no ${PLATFORM_LABEL[platform]} ainda não estão liberados.`);
      if (!t.externalPostId) throw new CommentError(`O ${PLATFORM_LABEL[platform]} não informou o endereço do post para comentar.`);
      const text = checkCommentText(platform, t.firstComment ?? "");
      await commentsClient(platform)!.create(await loadAccount(t.socialAccount), t.externalPostId, text);
      await db.postTarget.update({ where: { id: t.id }, data: { firstCommentStatus: "PUBLISHED", firstCommentError: null, firstCommentNextAt: null } });
      sent++;
    } catch (e) {
      const { message, final } = await explain(e, t.socialAccount);
      const wait = RETRY_MINUTES[t.firstCommentAttempts];
      const giveUp = final || wait === undefined;
      await db.postTarget.update({ where: { id: t.id }, data: {
        firstCommentStatus: giveUp ? "FAILED" : "PENDING", firstCommentError: message,
        firstCommentNextAt: giveUp ? null : new Date(now.getTime() + wait * MINUTE) } });
    }
  }));
  return sent;
}

// Botão "Tentar comentar de novo". O worker envia em até um minuto.
export async function retryFirstComment(scope: Prisma.CompanyWhereInput, targetId: string, now = new Date()) {
  const t = await db.postTarget.findFirst({
    where: { id: targetId, status: "PUBLISHED", firstCommentStatus: "FAILED", post: { company: scope } },
    select: { id: true, post: { select: { company: { select: { workspaceId: true } } } } },
  });
  if (!t) throw new CommentError("Não há comentário com erro para tentar de novo.");
  await assertActivePlan(t.post.company.workspaceId);
  await db.postTarget.updateMany({ where: { id: t.id, firstCommentStatus: "FAILED" }, data: {
    firstCommentStatus: "PENDING", firstCommentError: null, firstCommentAttempts: 0, firstCommentNextAt: now } });
}
