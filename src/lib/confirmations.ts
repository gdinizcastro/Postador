// Confirmação dos posts do TikTok pedidos pela API ou pelo MCP. As diretrizes do TikTok exigem que a pessoa
// veja a prévia, escolha a privacidade (sem valor pré-marcado) e aceite a declaração de música antes do envio.
// - Só o destino do TikTok espera; as outras redes do mesmo post saem na hora marcada.
// - Sem confirmação até a hora, ele fica retido e quem cuida da conta é avisado (process-post.ts).
import type { Prisma } from "@/generated/prisma/client";
import { APPROVAL_HELD_MESSAGE, isWaitingApproval, requestApproval } from "./approvals";
import { db } from "./db";
import { BASE_URL } from "./env";
import { assertActivePlan } from "./limits";
import { EXPIRED_MEDIA_MESSAGE } from "./media";
import { PostError } from "./posts";
import { enqueuePost, removePostJob } from "./queue";
import { tiktokMaxChars } from "./social/tiktok-shared";
import type { TikTokOptions } from "./social/types";

export const confirmUrl = (postId: string) => `${BASE_URL}/app/confirmar?post=${postId}`;

// Destinos que ainda esperam a confirmação (com a mídia guardada).
export const awaitingConfirmation = (company: Prisma.CompanyWhereInput): Prisma.PostTargetWhereInput =>
  ({ needsConfirmation: true, status: { in: ["PENDING", "FAILED"] }, post: { company, media: { expiredAt: null } } });

export type ConfirmInput = { caption: string; privacy: string; tiktok: TikTokOptions };

const PRIVACIES = ["PUBLIC_TO_EVERYONE", "MUTUAL_FOLLOW_FRIENDS", "FOLLOWER_OF_CREATOR", "SELF_ONLY"];

// Confirma um destino. Antes da hora marcada, ele sai na hora marcada; depois dela, sai agora.
export async function confirmTarget(company: Prisma.CompanyWhereInput, targetId: string, input: ConfirmInput) {
  const t = await db.postTarget.findFirst({
    where: { AND: [awaitingConfirmation(company), { id: targetId }] },
    include: { post: { include: { media: { select: { expiredAt: true, kind: true } }, company: { select: { workspaceId: true } } } } },
  });
  if (!t) throw new PostError("Este post já foi confirmado ou não existe mais.");
  const post = t.post;
  await assertActivePlan(post.company.workspaceId);
  if (post.media.expiredAt) throw new PostError(EXPIRED_MEDIA_MESSAGE);
  if (post.status === "PUBLISHING") throw new PostError("As outras redes deste post estão sendo enviadas agora. Tente de novo em um minuto.");
  if (!PRIVACIES.includes(input.privacy)) throw new PostError("Escolha quem pode ver o post no TikTok.");
  if (input.tiktok.brandedContent && input.privacy === "SELF_ONLY") throw new PostError("Conteúdo de marca no TikTok não pode ser privado (Só eu).");
  const caption = input.caption.trim();
  if (!caption) throw new PostError("Escreva a legenda.");
  const max = tiktokMaxChars(post.media.kind);
  if (caption.length > max) throw new PostError(`O TikTok aceita até ${max.toLocaleString("pt-BR")} caracteres.`);

  const captionChanged = caption !== (t.captionOverride ?? post.caption);
  // Texto novo num post que o cliente aprova: ele precisa ver de novo antes de sair.
  const askAgain = captionChanged && post.approvalStatus !== "NONE";
  const waiting = askAgain || isWaitingApproval(post.approvalStatus);
  const now = new Date();
  const onTime = post.status === "SCHEDULED" && post.scheduledAt > now;
  const publishNow = !waiting && !onTime;
  if (publishNow) {
    try {
      await removePostJob(post.id);
    } catch (e) {
      throw new PostError((e as Error).message);
    }
  }
  await db.$transaction(async (tx) => {
    const { count } = await tx.postTarget.updateMany({ where: { id: t.id, needsConfirmation: true }, data: {
      needsConfirmation: false,
      options: { tiktokPrivacy: input.privacy, tiktok: input.tiktok },
      ...(captionChanged ? { captionOverride: caption } : {}),
      // Retido e agora só falta o cliente aprovar: continua retido, com o motivo certo.
      ...(!waiting ? { status: "PENDING", error: null } : t.status === "FAILED" ? { error: APPROVAL_HELD_MESSAGE } : {}),
    } });
    if (!count) throw new PostError("Este post já foi confirmado.");
    if (publishNow) await tx.post.update({ where: { id: post.id }, data: { status: "SCHEDULED", scheduledAt: now } });
  });
  if (publishNow) await enqueuePost(post.id, now);
  if (askAgain) await requestApproval(post.id);
  return { result: publishNow ? "now" as const : waiting ? "approval" as const : "scheduled" as const, scheduledAt: post.scheduledAt };
}
