import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { CanvaError, connectCanva, openCanvaDesign } from "@/lib/canva";
import { addParams, consumeCanvaOAuthState } from "@/lib/canva-oauth";
import { requireWorkspace } from "@/lib/session";

// Volta do OAuth do Canva: guarda os tokens e, se a conexão começou por um "Editar no Canva",
// abre o editor direto.
export async function GET(req: NextRequest) {
  const { user } = await requireWorkspace();
  const q = req.nextUrl.searchParams;
  const st = await consumeCanvaOAuthState(q.get("state"));
  if (!st) redirect(addParams("/app/conta", { erro: "A conexão com o Canva expirou ou não é válida. Tente de novo." }));
  if (q.get("error")) redirect(addParams(st.back, { erro: "Canva: autorização cancelada." }));
  const code = q.get("code");
  if (!code) redirect(addParams(st.back, { erro: "O Canva não devolveu o código de autorização." }));

  let erro: string | null = null;
  let editUrl: string | null = null;
  try {
    await connectCanva(user.id, code, st.verifier);
  } catch (e) {
    console.error("[canva] falha ao conectar:", e);
    erro = `Não foi possível conectar o Canva: ${(e as Error).message}`;
  }
  if (!erro && st.draftId) {
    try {
      editUrl = await openCanvaDesign(st.draftId, user.id);
    } catch (e) {
      if (!(e instanceof CanvaError)) console.error("[canva] falha ao abrir o design:", e);
      erro = `Canva conectado, mas não deu para abrir o design: ${(e as Error).message}`;
    }
  }
  if (editUrl) redirect(editUrl);
  redirect(addParams(st.back, erro ? { erro } : { ok: "Canva conectado." }));
}
