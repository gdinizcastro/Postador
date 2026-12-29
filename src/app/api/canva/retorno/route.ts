import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { CanvaError, finishCanvaReturn, isCanvaReturnFromApp } from "@/lib/canva";
import { addParams } from "@/lib/canva-oauth";
import { isNativeAppUA, returnToApp } from "@/lib/native-app";
import { limitsOf } from "@/lib/plans";
import { requireWorkspace } from "@/lib/session";

// Return URL do app no Canva: a pessoa terminou de editar e clicou em voltar.
// Exporta a imagem e reabre a nova publicação com ela e com a legenda de antes.
export async function GET(req: NextRequest) {
  const jwt = req.nextUrl.searchParams.get("correlation_jwt");
  // Saiu do app de celular: volta para lá, e é o app (com a sessão dele) que traz a imagem.
  const ua = req.headers.get("user-agent");
  if (jwt && !isNativeAppUA(ua) && isCanvaReturnFromApp(jwt))
    return returnToApp(`/app/canva/voltar?${new URLSearchParams({ correlation_jwt: jwt })}`, ua);

  const { user, workspace } = await requireWorkspace();
  if (!jwt) redirect(addParams("/app/publicacoes/nova", { erro: "O Canva não informou qual design foi editado." }));

  let draftId: string | null = null;
  let erro: string | null = null;
  try {
    draftId = (await finishCanvaReturn(jwt, user.id, limitsOf(workspace).maxUploadMB * 1024 * 1024)).id;
  } catch (e) {
    if (!(e instanceof CanvaError)) console.error("[canva] falha na volta do Canva:", e);
    erro = e instanceof CanvaError ? e.message : `Não foi possível trazer a imagem do Canva: ${(e as Error).message}`;
  }
  redirect(addParams("/app/publicacoes/nova", draftId ? { canva: draftId, ok: "Imagem do Canva pronta no post." } : { erro }));
}
