import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { AFFILIATE_COOKIE, AFFILIATE_COOKIE_DAYS } from "@/lib/affiliates-shared";
import { countClick, findActiveAffiliate } from "@/lib/affiliates";
import { BASE_URL } from "@/lib/env";
import { isBot } from "@/lib/locale";

// Link do afiliado: postador.site/r/<código>. Guarda quem indicou por 60 dias e abre a home.
// Vale o último link clicado. Link inexistente ou suspenso só abre a home.
export async function GET(req: NextRequest, { params }: { params: Promise<{ codigo: string }> }) {
  const affiliate = await findActiveAffiliate((await params).codigo);
  if (affiliate) {
    (await cookies()).set(AFFILIATE_COOKIE, affiliate.id, {
      httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: AFFILIATE_COOKIE_DAYS * 86_400,
    });
    if (!isBot(req.headers.get("user-agent"))) await countClick(affiliate.id).catch(() => {});
  }
  const res = NextResponse.redirect(new URL("/", BASE_URL));
  res.headers.set("Cache-Control", "no-store");
  return res;
}
