"use server";

import { ApprovalError } from "@/lib/approvals";
import { confirmTarget, type ConfirmInput } from "@/lib/confirmations";
import { formatDateTime } from "@/lib/format";
import { LimitError } from "@/lib/limits";
import { PostError } from "@/lib/posts";
import { companyWhere, permissionError, requireWorkspace } from "@/lib/session";

export type ConfirmState = { ok: true; message: string } | { ok: false; error: string };

export async function confirmTikTokAction(targetId: string, input: ConfirmInput): Promise<ConfirmState> {
  const ctx = await requireWorkspace();
  const denied = permissionError(ctx, "publish");
  if (denied) return { ok: false, error: denied };
  try {
    const r = await confirmTarget(companyWhere(ctx), targetId, {
      caption: String(input.caption ?? ""), privacy: String(input.privacy ?? ""),
      tiktok: {
        allowComment: !!input.tiktok?.allowComment, allowDuet: !!input.tiktok?.allowDuet, allowStitch: !!input.tiktok?.allowStitch,
        brandOrganic: !!input.tiktok?.brandOrganic, brandedContent: !!input.tiktok?.brandedContent,
      },
    });
    // Sem revalidatePath: a tela seria refeita sem este post e a mensagem sumiria antes de a pessoa ler.
    return { ok: true, message: r.result === "now" ? "Confirmado. O post está sendo enviado e pode levar alguns minutos para aparecer no perfil."
      : r.result === "approval" ? "Confirmado. Agora falta a aprovação do cliente."
      : `Confirmado. O post sai em ${formatDateTime(r.scheduledAt)}.` };
  } catch (e) {
    if (e instanceof PostError || e instanceof LimitError || e instanceof ApprovalError) return { ok: false, error: e.message };
    throw e;
  }
}
