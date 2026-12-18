"use server";

import { db } from "@/lib/db";
import { requireWorkspace } from "@/lib/session";
import { loadAccount } from "@/lib/social";
import { isAuthError, markNeedsReconnect, reconnectHref, reconnectMessage } from "@/lib/social/reconnect";
import { tiktokCreatorInfo, type TikTokCreatorInfo } from "@/lib/social/tiktok";

// reconnect: link do botão "Reconectar" quando o TikTok não aceita mais a conexão.
export type CreatorInfoResult = { ok: true; info: TikTokCreatorInfo } | { ok: false; error: string; reconnect?: string };

// Consulta os dados atuais do criador no TikTok sempre que a conta é escolhida na tela de publicação
// (nome, privacidades permitidas, interações desligadas e duração máxima do vídeo).
export async function tiktokCreatorInfoAction(accountId: string): Promise<CreatorInfoResult> {
  const { workspace } = await requireWorkspace();
  const sa = await db.socialAccount.findFirst({ where: { id: accountId, platform: "TIKTOK", company: { workspaceId: workspace.id } } });
  if (!sa) return { ok: false, error: "Conta do TikTok não encontrada." };
  try {
    return { ok: true, info: await tiktokCreatorInfo(await loadAccount(sa)) };
  } catch (e) {
    const msg = (e as Error).message || "";
    if (isAuthError(msg)) {
      await markNeedsReconnect(sa.id);
      return { ok: false, error: reconnectMessage("TIKTOK"), reconnect: reconnectHref("TIKTOK", sa.companyId) };
    }
    // O TikTok usa este código quando o criador atingiu o limite de posts no momento.
    if (/spam_risk|reached_active_user_cap|too_many/i.test(msg))
      return { ok: false, error: "Esta conta do TikTok não pode publicar agora (limite de posts atingido). Tente mais tarde." };
    return { ok: false, error: `Não foi possível consultar a conta no TikTok: ${msg}` };
  }
}
