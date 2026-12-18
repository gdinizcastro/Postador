import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { BASE_URL } from "@/lib/env";
import { db } from "@/lib/db";
import { claimPromo } from "@/lib/promo";

// Depois do cadastro (ou login) vindo da página de oferta: liga a oferta à conta e abre o checkout.
// Quem já é cliente (já assinou ou pagou Pix) não ganha a oferta e vai para o checkout normal.
export async function GET(req: Request, { params }: RouteContext<"/app/oferta/[codigo]">) {
  const { codigo } = await params;
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) return NextResponse.redirect(new URL(`/cadastrar?oferta=${encodeURIComponent(codigo)}`, BASE_URL));
  const membership = await db.membership.findFirst({ where: { userId: session.user.id, role: "OWNER" }, orderBy: { createdAt: "asc" } });
  const ok = membership ? await claimPromo(membership.workspaceId, codigo) : false;
  return NextResponse.redirect(new URL(ok ? "/app/checkout?oferta=1" : "/app/checkout", BASE_URL));
}
