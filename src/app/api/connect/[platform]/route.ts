import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { withQuery } from "@/lib/action-result";
import { limitsOf } from "@/lib/plans";
import { createOAuthState } from "@/lib/oauth-state";
import { getProvider, newPkceVerifier } from "@/lib/social/providers";
import { db } from "@/lib/db";
import { getActiveCompany, requireWorkspace } from "@/lib/session";

// Inicia a conexão de uma rede na empresa ativa: /api/connect/meta | tiktok | x
// ?empresa=<id> conecta numa empresa específica (botão "Reconectar" de uma conta expirada).
export async function GET(req: NextRequest, ctx: RouteContext<"/api/connect/[platform]">) {
  const { platform } = await ctx.params;
  const provider = getProvider(platform);
  if (!provider) redirect(withQuery("/app/contas", { erro: "Rede desconhecida." }));

  const { workspace } = await requireWorkspace();
  const empresa = req.nextUrl.searchParams.get("empresa");
  const company = (empresa && await db.company.findFirst({ where: { id: empresa, workspaceId: workspace.id } }))
    || await getActiveCompany(workspace.id);
  if (!company) redirect("/app/empresas?primeira=1");

  const plan = limitsOf(workspace);
  if (!provider.platforms.some((p) => plan.platforms.includes(p)))
    redirect(withQuery("/app/contas", { erro: `${provider.label} não está disponível no plano ${plan.label}.` }));
  if (!provider.configured())
    redirect(withQuery("/app/contas", { erro: `${provider.label} ainda não foi configurado no servidor (faltam as chaves do app no .env).` }));

  const verifier = provider.needsVerifier ? newPkceVerifier() : undefined;
  const state = await createOAuthState(company.id, verifier);
  redirect(provider.start(state, verifier));
}
