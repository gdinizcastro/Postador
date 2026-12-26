import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { checkAppBinding, redeemOneTimeToken } from "@/lib/native-app";

// No app (WebView): recebe o token do login com Google feito no navegador e entra.
// `v` é o segredo que só o app conhece (ver bindTokenToApp).
export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token") ?? "";
  const v = req.nextUrl.searchParams.get("v") ?? "";
  const fail = () => redirect("/entrar?erro=" + encodeURIComponent("Não foi possível entrar com o Google. Tente de novo."));
  if (!token || !v || !(await checkAppBinding(token, v))) fail();
  if (!(await redeemOneTimeToken(token, req.headers))) fail();
  redirect("/app");
}
