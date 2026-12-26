// Publicação de um post agendado. Separado do index.ts para poder ser testado sem Redis.
import { db } from "../lib/db";
import { releaseMedia } from "../lib/media";
import { dropLocalCopy, localCopy } from "../lib/storage";
import { enqueuePost, publishQueue } from "../lib/queue";
import { sendFirstComments } from "../lib/comments";
import { loadAccount, mediaFile, publishTo } from "../lib/social";
import { isAuthError, markNeedsReconnect, reconnectMessage } from "../lib/social/reconnect";
import { prepareInstagramImage } from "../lib/social/instagram-image";
import type { PublishOptions } from "../lib/social/types";
import { ACCOUNT_OUT_MESSAGE, usableAccounts } from "../lib/limits";
import { isActivePlan, PLAN_SELECT } from "../lib/plans";
import { chargeXPost, undoXPost, XCreditError } from "../lib/x-credits";
import { APPROVAL_HELD_MESSAGE, isWaitingApproval, notifyHeld } from "../lib/approvals";
import { onConfirmationHeld } from "../lib/notify";

export const HELD_MESSAGE = "Não publicado: a conta está sem plano. Assine o Pro e clique em Tentar de novo.";
export const DISABLED_MESSAGE = "Não publicado: a conta está suspensa. Fale com contato@postador.site.";

export const CONFIRM_HELD_MESSAGE = "Não publicado: falta você confirmar este post do TikTok. Confirme para ele sair.";

export class RetryableError extends Error {}

// Erros que não se resolvem tentando de novo (formato ou proporção da mídia, por exemplo):
// o destino vira "com erro" na hora, sem as tentativas automáticas.
const PERMANENT = /aspect ratio|not supported|unsupported|invalid (image|video|media)|media type|\baceita\b|muito (grande|longo|curto)|too (large|long|short)/i;
export const isPermanentError = (message: string) => PERMANENT.test(message);

// Publica os destinos pendentes do post, cada um de forma independente.
// - Destino que dá certo: PUBLISHED (com link quando a rede informa).
// - Destino que falha: guarda o motivo; se ainda houver tentativas automáticas, continua PENDING
//   e o BullMQ tenta de novo (só os pendentes são refeitos). Na última tentativa vira FAILED.
// Quando tudo foi publicado, a mídia é apagada do disco.
export async function processPost(postId: string, opts: { lastAttempt: boolean }) {
  const post = await db.post.findUnique({
    where: { id: postId },
    include: { media: true, targets: { include: { socialAccount: true } } },
  });
  if (!post || post.status === "DONE") return; // cancelado ou já publicado
  let pending = post.targets.filter((t) => t.status === "PENDING");
  if (pending.length === 0) return;

  // Sem plano (tirado pelo administrador): o post fica retido, nada é publicado nem apagado.
  // Aparece como "não publicado" com o motivo; depois de assinar, a pessoa usa "Tentar de novo".
  // Conta desativada no painel de administração (todos os donos bloqueados): também fica retido.
  const ws = await db.workspace.findFirst({
    where: { companies: { some: { id: post.companyId } } },
    select: { id: true, ...PLAN_SELECT, memberships: { where: { role: "OWNER" }, select: { user: { select: { banned: true } } } } },
  });
  const disabled = !!ws && ws.memberships.length > 0 && ws.memberships.every((m) => m.user.banned);
  if (ws && (disabled || !isActivePlan(ws.plan))) {
    await db.$transaction([
      db.postTarget.updateMany({ where: { postId, status: "PENDING" }, data: { status: "FAILED", error: disabled ? DISABLED_MESSAGE : HELD_MESSAGE } }),
      db.post.update({ where: { id: postId }, data: { status: post.targets.some((t) => t.status === "PUBLISHED") ? "PARTIAL" : "FAILED" } }),
    ]);
    return;
  }
  // Aprovação do cliente (plano Agência): sem aprovação na hora marcada, fica retido e a agência é avisada.
  if (isWaitingApproval(post.approvalStatus)) {
    await db.$transaction([
      db.postTarget.updateMany({ where: { postId, status: "PENDING" }, data: { status: "FAILED", error: APPROVAL_HELD_MESSAGE } }),
      db.post.update({ where: { id: postId }, data: { status: post.targets.some((t) => t.status === "PUBLISHED") ? "PARTIAL" : "FAILED" } }),
    ]);
    await notifyHeld(postId);
    return;
  }
  // TikTok pedido pela API ou pelo MCP e não confirmado: fica retido, e as outras redes saem normalmente.
  if (pending.some((t) => t.needsConfirmation)) {
    const { count } = await db.postTarget.updateMany({
      where: { postId, status: "PENDING", needsConfirmation: true }, data: { status: "FAILED", error: CONFIRM_HELD_MESSAGE } });
    if (count) await onConfirmationHeld(postId);
    pending = pending.filter((t) => !t.needsConfirmation);
    if (pending.length === 0) {
      // Confirmado bem neste instante: continua agendado (a confirmação já o pôs de volta na fila).
      if (count) await db.post.update({ where: { id: postId }, data: { status: post.targets.some((t) => t.status === "PUBLISHED") ? "PARTIAL" : "FAILED" } });
      return;
    }
  }
  // Plano Grátis: as contas de rede além do limite (agendadas ainda no teste ou no plano pago) ficam de fora.
  const usable = ws && (await usableAccounts(ws.id, ws));
  const out = usable ? pending.filter((t) => !usable.has(t.socialAccountId)) : [];
  if (out.length) {
    await db.postTarget.updateMany({ where: { id: { in: out.map((t) => t.id) }, status: "PENDING" }, data: { status: "FAILED", error: ACCOUNT_OUT_MESSAGE } });
    pending = pending.filter((t) => !out.includes(t));
    if (pending.length === 0) {
      await db.post.update({ where: { id: postId }, data: { status: post.targets.some((t) => t.status === "PUBLISHED") ? "PARTIAL" : "FAILED" } });
      return;
    }
  }
  await db.post.update({ where: { id: postId }, data: { status: "PUBLISHING" } });

  // As redes leem do disco: se a mídia mora no servidor de arquivos, baixa uma cópia temporária.
  const media = mediaFile(post.media, await localCopy(post.media.fileName));
  try {
  await Promise.all(pending.map(async (t) => {
    const isX = t.socialAccount.platform === "X";
    try {
      const acc = await loadAccount(t.socialAccount);
      // Instagram: foto ajustada para a proporção aceita (e convertida para JPEG) numa cópia temporária.
      const opts = (t.options ?? {}) as PublishOptions;
      const ig = acc.platform === "INSTAGRAM" ? await prepareInstagramImage(media, { story: opts.format === "STORY" }) : null;
      const text = t.captionOverride ?? post.caption;
      let r;
      try {
        // X: usa os créditos comprados (devolvidos abaixo se o X recusar o post).
        if (isX && ws) await chargeXPost(ws.id, t.id, text);
        r = await publishTo(acc, ig?.media ?? media, text, opts);
      } finally {
        await ig?.cleanup();
      }
      await db.postTarget.update({ where: { id: t.id }, data: {
        status: "PUBLISHED", result: r.message, url: r.url ?? null, externalPostId: r.externalId ?? null, error: null,
        publishedAt: new Date(), attempts: { increment: 1 },
        ...(t.firstComment ? { firstCommentStatus: "PENDING", firstCommentNextAt: new Date() } : {}) } });
    } catch (e) {
      const message = (e as Error).message ?? "";
      if (isX) await undoXPost(t.id);
      // Token recusado pela rede: tentar de novo não adianta; a pessoa precisa reconectar a conta.
      if (isAuthError(message)) {
        await markNeedsReconnect(t.socialAccountId);
        await db.postTarget.update({ where: { id: t.id }, data: {
          status: "FAILED", error: `${reconnectMessage(t.socialAccount.platform)} Depois clique em Tentar de novo.`,
          attempts: { increment: 1 } } });
        return;
      }
      await db.postTarget.update({ where: { id: t.id }, data: {
        status: opts.lastAttempt || e instanceof XCreditError || isPermanentError(message) ? "FAILED" : "PENDING",
        error: message || "Erro desconhecido", attempts: { increment: 1 } } });
    }
  }));
  } finally {
    dropLocalCopy(post.media.fileName);
  }

  const targets = await db.postTarget.findMany({ where: { postId } });
  const count = (s: string) => targets.filter((t) => t.status === s).length;
  const published = count("PUBLISHED"), stillPending = count("PENDING");
  const status = published === targets.length ? "DONE"
    : stillPending > 0 ? "SCHEDULED" // aguardando nova tentativa automática
    : published > 0 ? "PARTIAL" : "FAILED";
  await db.post.update({ where: { id: postId }, data: { status } });
  // Primeiro comentário: o post já saiu, então uma falha aqui só gera nova tentativa do comentário.
  await sendFirstComments({ postId }).catch((e) => console.error(`[worker] primeiro comentário do post ${postId}:`, e));

  if (status === "DONE") await releaseMedia(post.mediaId);
  if (stillPending > 0) throw new RetryableError(`${stillPending} de ${targets.length} destino(s) falharam; nova tentativa em breve`);
  if (status !== "DONE") throw new Error(`${targets.length - published} de ${targets.length} destino(s) falharam`);
}

// Na partida do worker: garante que todo post agendado está na fila (ex.: se o Redis foi limpo)
// e apaga uploads abandonados (arquivo enviado mas post nunca criado).
export async function reconcile() {
  const posts = await db.post.findMany({ where: { status: { in: ["SCHEDULED", "PUBLISHING"] } } });
  let requeued = 0;
  for (const p of posts) {
    if (await publishQueue().getJob(p.id)) continue;
    if (p.status === "PUBLISHING") await db.post.update({ where: { id: p.id }, data: { status: "SCHEDULED" } });
    await enqueuePost(p.id, p.scheduledAt);
    requeued++;
  }
  const orphans = await db.media.findMany({
    where: { posts: { none: {} }, createdAt: { lt: new Date(Date.now() - 24 * 3600_000) } },
    select: { id: true },
  });
  for (const m of orphans) await releaseMedia(m.id);
  return { requeued, orphans: orphans.length };
}
