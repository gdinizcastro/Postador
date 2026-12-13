"use server";

import { revalidatePath } from "next/cache";
import { isDayKey, movePostToDay } from "@/lib/calendar";
import { LimitError } from "@/lib/limits";
import { PostError } from "@/lib/posts";
import { requireWorkspace } from "@/lib/session";

// Chamado ao soltar uma publicação em outro dia do calendário (mantém o horário).
export async function movePostAction(postId: string, day: string): Promise<{ error?: string }> {
  const { workspace } = await requireWorkspace();
  if (typeof postId !== "string" || !isDayKey(day)) return { error: "Data inválida." };
  try {
    await movePostToDay(workspace.id, postId, day);
  } catch (e) {
    if (e instanceof PostError || e instanceof LimitError) return { error: e.message };
    throw e;
  }
  revalidatePath("/app/calendario");
  revalidatePath("/app/publicacoes");
  return {};
}
