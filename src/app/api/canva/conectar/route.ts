import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { canvaAuthUrl, newCanvaVerifier } from "@/lib/canva";
import { canvaBlockReason } from "@/lib/canva-access";
import { addParams, createCanvaOAuthState, safeBack } from "@/lib/canva-oauth";
import { requireWorkspace } from "@/lib/session";

// Conecta a conta do Canva da pessoa. ?volta=/app/... diz para onde voltar;
// ?pedido=<id> (vindo do "Editar no Canva") segue direto para o editor depois de conectar.
export async function GET(req: NextRequest) {
  const ctx = await requireWorkspace();
  const q = req.nextUrl.searchParams;
  const back = safeBack(q.get("volta"));
  const block = canvaBlockReason(ctx.workspace);
  if (block) redirect(addParams(back, { erro: block }));
  const verifier = newCanvaVerifier();
  const state = await createCanvaOAuthState(verifier, back, q.get("pedido") || undefined);
  redirect(canvaAuthUrl(state, verifier));
}
