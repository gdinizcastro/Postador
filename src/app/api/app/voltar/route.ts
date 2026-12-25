import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { APP_RETURN_COOKIE, appReturnUrl, backToAppPage, safePath } from "@/lib/native-app";

// No navegador do celular, depois da conexão de uma rede: volta para o app na mesma página.
export async function GET(req: NextRequest) {
  const path = safePath(req.nextUrl.searchParams.get("path"));
  (await cookies()).delete(APP_RETURN_COOKIE);
  return backToAppPage(appReturnUrl("abrir", { path }, req.headers.get("user-agent")), "Pronto!");
}
