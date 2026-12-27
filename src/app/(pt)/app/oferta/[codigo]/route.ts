import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { BASE_URL } from "@/lib/env";
import { db } from "@/lib/db";
import { claimPromo, findPromo } from "@/lib/promo";

// Depois do cadastro (ou login) vindo da página de oferta: liga a oferta à conta e abre o checkout.
// O cupom do Pro + IA abre antes a tela do teste grátis dele; o desconto fica guardado para quando assinar.
// Quem já é cliente (já assinou ou pagou Pix) não ganha a oferta e vai para o checkout normal.
export async function GET(req: Request, { params }: RouteContext<"/app/oferta/[codigo]">) {
  const { codigo } = await params;
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) return NextResponse.redirect(new URL(`/cadastrar?oferta=${encodeURIComponent(codigo)}`, BASE_URL));
  const membership = await db.membership.findFirst({ where: { userId: session.user.id, role: "OWNER" }, orderBy: { createdAt: "asc" } });
  const ok = membership ? await claimPromo(membership.workspaceId, codigo) : false;
  if (findPromo(codigo)?.tier === "PRO_AI") return NextResponse.redirect(new URL("/app/plano?testar=pro-ia", BASE_URL));
  return NextResponse.redirect(new URL(ok ? "/app/checkout?oferta=1" : "/app/checkout", BASE_URL));
}
