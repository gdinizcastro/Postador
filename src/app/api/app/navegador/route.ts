import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import { createOneTimeToken, safePath } from "@/lib/native-app";

// No app (WebView): leva a pessoa ao navegador do celular já logada, para abrir `next`
// (ex.: /api/connect/meta). O app intercepta /api/app/abrir e abre no Chrome Custom Tab.
export async function GET(req: NextRequest) {
  const next = safePath(req.nextUrl.searchParams.get("next"));
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) redirect("/entrar");
  const token = await createOneTimeToken(req.headers);
  redirect(`/api/app/abrir?${new URLSearchParams({ token, next })}`);
}
