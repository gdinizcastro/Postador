import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import { CanvaError, connectCanva, openCanvaDesign } from "@/lib/canva";
import { addParams, consumeCanvaAppState, consumeCanvaOAuthState, isAppOAuthState, readCanvaAppState } from "@/lib/canva-oauth";
import { isNativeAppUA, returnToApp } from "@/lib/native-app";
import { requireWorkspace } from "@/lib/session";

const EXPIRED = "A conexão com o Canva expirou ou não é válida. Tente de novo.";

// Volta do OAuth do Canva: guarda os tokens e, se a conexão começou por um "Editar no Canva",
// abre o editor direto.
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const state = q.get("state");
  if (isAppOAuthState(state)) return fromApp(req, state);

  const { user } = await requireWorkspace();
  const st = await consumeCanvaOAuthState(state);
  if (!st) redirect(addParams("/app/conta", { erro: EXPIRED }));
  const r = await connect(q, user.id, st, false);
  redirect(r.editUrl ?? addParams(st.back, r.erro ? { erro: r.erro } : { ok: "Canva conectado." }));
}

// Conexão começada no app de celular. Normalmente volta no mesmo navegador, já com a sessão da pessoa.
// Se voltar em outro, sem sessão, quem termina é o app.
async function fromApp(req: NextRequest, state: string) {
  const q = req.nextUrl.searchParams;
  const ua = req.headers.get("user-agent");
  const inApp = isNativeAppUA(ua);
  const finish = (path: string) => (inApp ? redirect(path) : returnToApp(path, ua));

  const st = await readCanvaAppState(state);
  if (!st) return finish(addParams("/app/conta", { erro: EXPIRED }));
  const session = await auth.api.getSession({ headers: req.headers });
  if (session?.user.id !== st.userId) {
    if (!inApp) return returnToApp(`/app/canva/voltar?${q}`, ua);
    redirect(session ? addParams("/app/conta", { erro: EXPIRED }) : "/entrar");
  }
  if (!(await consumeCanvaAppState(state))) return finish(addParams("/app/conta", { erro: EXPIRED }));

  // Dentro do app, o editor abre pelo navegador (/api/canva/conectar); no navegador, segue direto.
  const r = await connect(q, st.userId, inApp ? { ...st, draftId: undefined } : st, true);
  if (r.editUrl) redirect(r.editUrl);
  if (inApp && !r.erro && st.draftId) redirect(`/api/canva/conectar?${new URLSearchParams({ pedido: st.draftId, volta: st.back })}`);
  return finish(addParams(st.back, r.erro ? { erro: r.erro } : { ok: "Canva conectado." }));
}

async function connect(q: URLSearchParams, userId: string, st: { verifier: string; draftId?: string }, app: boolean) {
  const fail = (erro: string) => ({ erro, editUrl: null });
  if (q.get("error")) return fail("Canva: autorização cancelada.");
  const code = q.get("code");
  if (!code) return fail("O Canva não devolveu o código de autorização.");
  try {
    await connectCanva(userId, code, st.verifier);
  } catch (e) {
    console.error("[canva] falha ao conectar:", e);
    return fail(`Não foi possível conectar o Canva: ${(e as Error).message}`);
  }
  if (!st.draftId) return { erro: null, editUrl: null };
  try {
    return { erro: null, editUrl: await openCanvaDesign(st.draftId, userId, app) };
  } catch (e) {
    if (!(e instanceof CanvaError)) console.error("[canva] falha ao abrir o design:", e);
    return fail(`Canva conectado, mas não deu para abrir o design: ${(e as Error).message}`);
  }
}
