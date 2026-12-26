import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { withQuery } from "@/lib/action-result";
import { commentsEnabledFor } from "@/lib/comments/config";
import { limitsOf } from "@/lib/plans";
import { X_CONNECT_MESSAGE } from "@/lib/x-credits";
import { createOAuthState } from "@/lib/oauth-state";
import { canConnect, getProvider, newPkceVerifier } from "@/lib/social/providers";
import { findVisibleCompany, getActiveCompany, requirePermission } from "@/lib/session";

// Inicia a conexão de uma rede na empresa ativa: /api/connect/meta | tiktok | x
// ?empresa=<id> conecta numa empresa específica (botão "Reconectar" de uma conta expirada).
export async function GET(req: NextRequest, route: RouteContext<"/api/connect/[platform]">) {
  const { platform } = await route.params;
  const provider = getProvider(platform);
  if (!provider) redirect(withQuery("/app/contas", { erro: "Rede desconhecida." }));

  const ctx = await requirePermission("companies", "/app/contas");
  const { workspace } = ctx;
  const empresa = req.nextUrl.searchParams.get("empresa");
  const company = await findVisibleCompany(ctx, empresa) || await getActiveCompany(ctx);
  if (!company) redirect("/app/empresas?primeira=1");

  const plan = limitsOf(workspace);
  if (!provider.platforms.some((p) => plan.platforms.includes(p)))
    redirect(withQuery("/app/contas", { erro: `${provider.label} não está disponível no plano ${plan.label}.` }));
  if (!canConnect(provider, ctx.user.email))
    redirect(withQuery("/app/contas", { erro: `${provider.label} ainda está em aprovação pela rede. Em breve estará disponível.` }));
  if (provider.slug === "x" && workspace.xCredits <= 0) redirect(withQuery("/app/plano/creditos-x", { erro: X_CONNECT_MESSAGE }));
  if (!provider.configured())
    redirect(withQuery("/app/contas", { erro: `${provider.label} ainda não foi configurado no servidor (faltam as chaves do app no .env).` }));

  const verifier = provider.needsVerifier ? newPkceVerifier() : undefined;
  const state = await createOAuthState(company.id, verifier);
  const comments = provider.platforms.some((p) => commentsEnabledFor(p, ctx.user.email));
  redirect(provider.start(state, { verifier, comments }));
}
