"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { userMessageOf, withQuery } from "@/lib/action-result";
import { LimitError } from "@/lib/limits";
import { mcpAllowed, MCP_UPGRADE_MESSAGE } from "@/lib/mcp/access";
import { createMcpToken, deleteMcpToken, revokeAuthorizedClient } from "@/lib/mcp/tokens";
import { permissionError, requireWorkspace } from "@/lib/session";

const PAGE = "/app/mcp";

export type CreateTokenState = { token?: string; erro?: string } | null;

// Cria um token pessoal e devolve o valor só nesta resposta (não vai para a URL nem para o banco).
export async function createTokenAction(_prev: CreateTokenState, formData: FormData): Promise<CreateTokenState> {
  const ctx = await requireWorkspace();
  const { user, workspace } = ctx;
  const denied = permissionError(ctx, "companies");
  if (denied) return { erro: denied };
  if (!mcpAllowed(workspace, user.email)) return { erro: MCP_UPGRADE_MESSAGE };
  try {
    const t = await createMcpToken(user.id, workspace.id, formData.get("name"));
    revalidatePath(PAGE);
    return { token: t.token };
  } catch (e) {
    if (e instanceof LimitError) return { erro: e.message };
    throw e;
  }
}

export async function deleteTokenAction(formData: FormData) {
  const { user } = await requireWorkspace();
  const erro = await userMessageOf(() => deleteMcpToken(user.id, String(formData.get("id"))));
  revalidatePath(PAGE);
  redirect(withQuery(PAGE, { erro, ok: erro ? null : "Token apagado. Quem usava esse token perdeu o acesso." }));
}

export async function revokeClientAction(formData: FormData) {
  const { user } = await requireWorkspace();
  await revokeAuthorizedClient(user.id, String(formData.get("clientId")));
  revalidatePath(PAGE);
  redirect(withQuery(PAGE, { ok: "Aplicativo desconectado." }));
}
