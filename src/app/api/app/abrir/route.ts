import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { APP_RETURN_COOKIE, APP_RETURN_MAX_AGE, safePath, redeemOneTimeToken } from "@/lib/native-app";

// No navegador do celular: entra com o token que veio do app e segue para `next`.
// Ao terminar (qualquer página do painel), o proxy manda de volta para o app (cookie APP_RETURN_COOKIE).
export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token") ?? "";
  const next = safePath(req.nextUrl.searchParams.get("next"));
  if (!token || !(await redeemOneTimeToken(token, req.headers))) redirect("/entrar?erro=" + encodeURIComponent("O link expirou. Volte ao app e tente de novo."));
  (await cookies()).set(APP_RETURN_COOKIE, "1", {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: APP_RETURN_MAX_AGE,
  });
  redirect(next);
}
