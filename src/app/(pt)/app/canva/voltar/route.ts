import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";

// No app de celular: a volta do Canva chegou pelo navegador e foi passada para cá
// (o app só abre páginas de /app). Segue para a rota de verdade, agora com a sessão do app.
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const keep = new URLSearchParams();
  for (const k of ["correlation_jwt", "code", "state", "error"]) {
    const v = q.get(k);
    if (v) keep.set(k, v);
  }
  redirect(`/api/canva/${keep.has("correlation_jwt") ? "retorno" : "callback"}?${keep}`);
}
