import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { withQuery } from "@/lib/action-result";
import { connectDiscoveredAccounts } from "@/lib/companies";
import { consumeOAuthState } from "@/lib/oauth-state";
import { getProvider } from "@/lib/social/providers";
import { requirePermission, setActiveCompanyCookie } from "@/lib/session";

// Retorno do OAuth: troca o código por tokens e salva as contas na empresa que
// estava ativa quando a conexão começou (guardada no cookie de estado).
export async function GET(req: NextRequest, ctx: RouteContext<"/api/connect/[platform]/callback">) {
  const { platform } = await ctx.params;
  const provider = getProvider(platform);
  const q = req.nextUrl.searchParams;
  const back = (params: Record<string, string | null>) => redirect(withQuery("/app/contas", params));

  if (!provider) back({ erro: "Rede desconhecida." });
  const { workspace } = await requirePermission("companies", "/app/contas");
  const st = await consumeOAuthState(q.get("state"));
  if (!st) back({ erro: "A conexão expirou ou não é válida. Tente de novo." });
  if (q.get("error")) back({ erro: `${provider!.label}: autorização cancelada.` });
  const code = q.get("code");
  if (!code) back({ erro: `${provider!.label} não devolveu o código de autorização.` });

  let result: Awaited<ReturnType<typeof connectDiscoveredAccounts>>;
  try {
    const found = await provider!.finish(code!, st!.verifier);
    result = await connectDiscoveredAccounts(workspace.id, st!.companyId, found);
  } catch (e) {
    console.error(`[connect:${platform}]`, e);
    return back({ erro: `Não foi possível conectar ${provider!.label}: ${(e as Error).message}` });
  }
  await setActiveCompanyCookie(st!.companyId);

  const n = result.accepted.length;
  const ok = n === 0 ? null : n === 1 ? `1 conta conectada: ${result.accepted[0].name}.` : `${n} contas conectadas.`;
  const skipped = result.skipped.map((s) => `${s.account.name} (${s.reason})`).join(" ");
  const nothing = n === 0 && !skipped ? `Nenhuma conta encontrada em ${provider!.label}.` : null;
  back({ ok, erro: skipped ? `Não conectadas: ${skipped}` : nothing });
}
