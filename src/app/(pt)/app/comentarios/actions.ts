"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { actOnComment, CommentError, type CommentAction } from "@/lib/comments";
import { commentPlatforms } from "@/lib/comments/config";
import { LimitError } from "@/lib/limits";
import { companyWhere, permissionError, requireWorkspace } from "@/lib/session";

const PAGE = "/app/comentarios";

// Faz a ação e devolve a mensagem de erro, ou null se deu certo.
async function act(form: FormData, action: CommentAction): Promise<string | null> {
  const ctx = await requireWorkspace();
  const denied = permissionError(ctx, "publish");
  if (denied) return denied;
  try {
    await actOnComment(companyWhere(ctx), commentPlatforms(ctx.user.email), {
      targetId: String(form.get("targetId")), commentId: String(form.get("commentId")), ...action });
  } catch (e) {
    if (e instanceof CommentError || e instanceof LimitError) return e.message;
    throw e;
  }
  revalidatePath(PAGE);
  return null;
}

export type ReplyState = { error: string | null; sent: number };

// Não redireciona: se a rede recusar, o texto digitado continua na tela.
export async function replyAction(prev: ReplyState, form: FormData): Promise<ReplyState> {
  const error = await act(form, { kind: "reply", text: String(form.get("text") ?? "") });
  return { error, sent: error ? prev.sent : prev.sent + 1 };
}

const DONE = { hide: "Comentário ocultado.", show: "Comentário visível de novo.", delete: "Comentário excluído." };

export async function moderateAction(form: FormData) {
  const kind = String(form.get("kind")) as keyof typeof DONE;
  const error = Object.hasOwn(DONE, kind) ? await act(form, { kind }) : "Ação desconhecida.";
  const back = String(form.get("back") ?? "");
  const url = new URL(back.startsWith(`${PAGE}?`) ? back : PAGE, "http://x");
  url.searchParams.set(error ? "erro" : "ok", error ?? DONE[kind]);
  redirect(url.pathname + url.search);
}
