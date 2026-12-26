import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import { appIntentUrl, backToAppPage, bindTokenToApp, createOneTimeToken, isChallenge } from "@/lib/native-app";

// No navegador do celular, depois de entrar com o Google: manda a sessão para o app.
export async function GET(req: NextRequest) {
  const c = req.nextUrl.searchParams.get("c");
  if (!isChallenge(c)) redirect("/entrar");
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) redirect("/entrar?erro=" + encodeURIComponent("Não foi possível entrar com o Google. Tente de novo."));
  const token = await createOneTimeToken(req.headers);
  await bindTokenToApp(token, c);
  return backToAppPage(appIntentUrl("entrar", { token }), "Você entrou!");
}
