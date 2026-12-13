import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

// Checagem rápida de cookie: quem não tem sessão vai para /entrar.
// A validação real da sessão acontece no servidor (src/lib/session.ts).
export function proxy(request: NextRequest) {
  if (!getSessionCookie(request)) {
    return NextResponse.redirect(new URL("/entrar", request.url));
  }
  return NextResponse.next();
}

export const config = { matcher: ["/app/:path*"] };
