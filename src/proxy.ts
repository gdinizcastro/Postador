import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

// Checagem rápida de cookie: quem não tem sessão vai para /entrar.
// A validação real da sessão acontece no servidor (src/lib/session.ts).
export function proxy(request: NextRequest) {
  if (!getSessionCookie(request)) {
    // Link da oferta (página de anúncios) sem sessão: cria a conta com a oferta.
    const oferta = request.nextUrl.pathname.match(/^\/app\/oferta\/([\w-]+)$/);
    if (oferta) return NextResponse.redirect(new URL(`/cadastrar?oferta=${oferta[1]}`, request.url));
    return NextResponse.redirect(new URL("/entrar", request.url));
  }
  return NextResponse.next();
}

export const config = { matcher: ["/app/:path*"] };
