"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { LimitError } from "@/lib/limits";
import { ApprovalError, resendApproval } from "@/lib/approvals";
import { cancelPost, createPost, PostError, reschedulePost, retryPost, updatePostCaption } from "@/lib/posts";
import { CommentError, retryFirstComment } from "@/lib/comments";
import { commentPlatforms } from "@/lib/comments/config";
import { canSeePost, companyWhere, findVisibleCompany, permissionError, requireWorkspace, type WorkspaceCtx } from "@/lib/session";
import type { MetaFormat, TikTokOptions } from "@/lib/social/types";

const friendly = (e: unknown) => (e instanceof PostError || e instanceof LimitError || e instanceof ApprovalError || e instanceof CommentError ? e.message : null);

export type CreateState = { error?: string } | undefined;

// Chamado pelo formulário de nova publicação (a mídia já foi enviada para /api/media).
export async function createPostAction(input: {
  companyId: string;
  mediaId: string;
  caption: string;
  scheduledAt: string | null; // ISO; null = publicar agora
  accountIds: string[];
  captionOverrides: Record<string, string>;
  tiktokPrivacy?: string;
  tiktok?: TikTokOptions;
  formats?: Partial<Record<"FACEBOOK" | "INSTAGRAM", MetaFormat>>;
  firstComment?: string;
}): Promise<CreateState> {
  const ctx = await requireWorkspace();
  const { user, workspace } = ctx;
  const denied = permissionError(ctx, "publish");
  if (denied) return { error: denied };
  if (!(await findVisibleCompany(ctx, input.companyId))) return { error: "Empresa não encontrada." };
  try {
    await createPost(workspace.id, {
      companyId: input.companyId,
      createdById: user.id,
      caption: input.caption,
      mediaId: input.mediaId,
      scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : new Date(),
      accountIds: input.accountIds,
      captionOverrides: input.captionOverrides,
      options: { tiktokPrivacy: input.tiktokPrivacy, tiktok: input.tiktok },
      formats: input.formats,
      firstComment: input.firstComment ? { text: input.firstComment, platforms: commentPlatforms(user.email) } : undefined,
    });
  } catch (e) {
    const msg = friendly(e);
    if (msg) return { error: msg };
    throw e;
  }
  revalidatePath("/app/publicacoes");
    const tiktokNote = input.tiktokPrivacy ? " No TikTok, o post pode levar alguns minutos para processar e aparecer no perfil." : "";
  const ok = (input.scheduledAt ? "Publicação agendada." : "Publicação enviada para a fila; sai em instantes.") + tiktokNote;
  redirect(`/app/publicacoes?empresa=${input.companyId}&ok=${encodeURIComponent(ok)}`);
}

// Ações dos botões do painel. Voltam para a mesma tela, com a mensagem de erro se houver.
async function run(form: FormData, fn: (workspaceId: string, ctx: WorkspaceCtx) => Promise<void>) {
  const back = String(form.get("back") || "/app/publicacoes");
  const safeBack = /^\/app\/(publicacoes|calendario)(\?|\/|$)/.test(back) ? back : "/app/publicacoes";
  const ctx = await requireWorkspace();
  let error: string | null = permissionError(ctx, "publish");
  try {
    if (!error && !(await canSeePost(ctx, String(form.get("postId"))))) error = "Publicação não encontrada.";
    if (!error) await fn(ctx.workspace.id, ctx);
  } catch (e) {
    error = friendly(e) ?? (e as Error).message;
  }
  revalidatePath("/app/publicacoes");
  revalidatePath("/app/calendario");
  const url = new URL(safeBack, "http://x");
  url.searchParams.delete("erro");
  if (error) url.searchParams.set("erro", error);
  redirect(url.pathname + url.search);
}

export async function retryAction(form: FormData) {
  // scheduledAt: nova data de um post retido (aprovado depois da hora); sem ela, publica agora.
  const at = form.get("scheduledAt") ? new Date(String(form.get("scheduledAt"))) : undefined;
  await run(form, (ws) => retryPost(ws, String(form.get("postId")), (form.get("targetId") as string) || undefined, at));
}

export async function resendApprovalAction(form: FormData) {
  await run(form, (ws) => resendApproval(ws, String(form.get("postId"))));
}

export async function updateCaptionAction(form: FormData) {
  const firstComment = form.get("firstComment"); // o campo só aparece quando a função está ligada
  await run(form, (ws, ctx) => updatePostCaption(ws, String(form.get("postId")), String(form.get("caption") ?? ""),
    typeof firstComment === "string" ? { text: firstComment, platforms: commentPlatforms(ctx.user.email) } : undefined));
}

export async function retryFirstCommentAction(form: FormData) {
  await run(form, (_ws, ctx) => retryFirstComment(companyWhere(ctx), String(form.get("targetId"))));
}

export async function cancelAction(form: FormData) {
  await run(form, (ws) => cancelPost(ws, String(form.get("postId"))));
}

export async function rescheduleAction(form: FormData) {
  await run(form, (ws) => reschedulePost(ws, String(form.get("postId")), new Date(String(form.get("scheduledAt")))));
}
