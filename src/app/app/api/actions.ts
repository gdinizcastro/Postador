"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { userMessageOf, withQuery } from "@/lib/action-result";
import { apiLimitsFor } from "@/lib/api/config";
import { createApiKey, revokeApiKey } from "@/lib/api/keys";
import { NotFoundError } from "@/lib/companies";
import { LimitError } from "@/lib/limits";
import { permissionError, requirePermission, requireWorkspace } from "@/lib/session";

const PAGE = "/app/api";

export type CreateKeyState = { key?: string; erro?: string } | null;

// Cria a chave e devolve o valor só nesta resposta (não vai para a URL nem para o banco).
export async function createKeyAction(_prev: CreateKeyState, form: FormData): Promise<CreateKeyState> {
  const ctx = await requireWorkspace();
  const denied = permissionError(ctx, "companies");
  if (denied) return { erro: denied };
  if (!apiLimitsFor(ctx.workspace, ctx.user.email)) return { erro: "A API não está disponível no seu plano." };
  try {
    const r = await createApiKey(ctx.workspace.id, ctx.user.id, {
      name: form.get("name"), companyId: String(form.get("companyId") ?? "") || null, readOnly: form.get("readOnly") === "on",
    });
    revalidatePath(PAGE);
    return { key: r.key };
  } catch (e) {
    if (e instanceof LimitError || e instanceof NotFoundError) return { erro: e.message };
    throw e;
  }
}

export async function revokeKeyAction(form: FormData) {
  const { workspace } = await requirePermission("companies", PAGE);
  const erro = await userMessageOf(() => revokeApiKey(workspace.id, String(form.get("id"))));
  revalidatePath(PAGE);
  redirect(withQuery(PAGE, { erro, ok: erro ? null : "Chave apagada. O sistema que usava essa chave perdeu o acesso." }));
}
