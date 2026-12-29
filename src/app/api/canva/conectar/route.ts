import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { CanvaError, canvaAuthUrl, newCanvaVerifier, openCanvaDesign } from "@/lib/canva";
import { canvaBlockReason } from "@/lib/canva-access";
import { addParams, createCanvaAppState, createCanvaOAuthState, safeBack } from "@/lib/canva-oauth";
import { db } from "@/lib/db";
import { APP_RETURN_COOKIE } from "@/lib/native-app-shared";
import { requireWorkspace } from "@/lib/session";

// Conecta a conta do Canva da pessoa. ?volta=/app/... diz para onde voltar;
// ?pedido=<id> (vindo do "Editar no Canva") segue para o editor: direto, se a conta já está
// conectada (caminho do app de celular), ou depois de conectar.
export async function GET(req: NextRequest) {
  const ctx = await requireWorkspace();
  const q = req.nextUrl.searchParams;
  const back = safeBack(q.get("volta"));
  // Aberto pelo app de celular (ver src/app/api/app/abrir).
  const fromApp = req.cookies.has(APP_RETURN_COOKIE);
  const draft = q.get("pedido")
    ? await db.canvaDesign.findFirst({ where: { id: q.get("pedido")!, userId: ctx.user.id }, select: { id: true, workspaceId: true } })
    : null;
  // O navegador do celular não sabe qual conta está ativa no app: vale a conta do rascunho.
  const workspace = ctx.workspaces.some((w) => w.id === draft?.workspaceId)
    ? await db.workspace.findUniqueOrThrow({ where: { id: draft!.workspaceId } })
    : ctx.workspace;
  const block = canvaBlockReason(workspace);
  if (block) redirect(addParams(back, { erro: block }));

  if (draft) {
    let url: string | null = null;
    let erro: string | null = null;
    try {
      url = await openCanvaDesign(draft.id, ctx.user.id, fromApp);
    } catch (e) {
      if (!(e instanceof CanvaError)) console.error("[canva] falha ao abrir o editor:", e);
      erro = e instanceof CanvaError ? e.message : `O Canva não abriu: ${(e as Error).message}`;
    }
    if (erro) redirect(addParams(back, { erro }));
    if (url) redirect(url);
  }

  const verifier = newCanvaVerifier();
  const state = fromApp
    ? await createCanvaAppState({ userId: ctx.user.id, verifier, back, draftId: draft?.id })
    : await createCanvaOAuthState(verifier, back, draft?.id);
  redirect(canvaAuthUrl(state, verifier));
}
