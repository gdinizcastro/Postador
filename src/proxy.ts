import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";
import { homeRedirect, LANG_COOKIE, parseLang } from "@/lib/locale";
import { APP_PURCHASE_PATH, APP_RETURN_COOKIE, isNativeAppUA } from "@/lib/native-app-shared";

const YEAR = 365 * 24 * 3600;

// Home: quem não usa português no navegador vai para /en (robôs nunca são redirecionados).
// O seletor de idioma manda ?lang=pt ou ?lang=en: guardamos a escolha num cookie e ela vale dali em diante.
function home(request: NextRequest) {
  const asked = parseLang(request.nextUrl.searchParams.get("lang"));
  if (asked) {
    const url = request.nextUrl.clone();
    url.searchParams.delete("lang");
    if (asked === "en") url.pathname = "/en";
    const res = NextResponse.redirect(url);
    res.cookies.set(LANG_COOKIE, asked, { path: "/", maxAge: YEAR, sameSite: "lax" });
    return res;
  }
  if (request.method !== "GET" && request.method !== "HEAD") return NextResponse.next();
  const target = homeRedirect({
    userAgent: request.headers.get("user-agent"),
    acceptLanguage: request.headers.get("accept-language"),
    cookie: request.cookies.get(LANG_COOKIE)?.value,
  });
  if (target === "en") {
    const url = request.nextUrl.clone();
    url.pathname = "/en";
    return NextResponse.redirect(url); // 307: temporário, o Google continua indexando a home em português
  }
  return NextResponse.next();
}

// Checagem rápida de cookie: quem não tem sessão vai para /entrar.
// A validação real da sessão acontece no servidor (src/lib/session.ts).
export function proxy(request: NextRequest) {
  if (request.nextUrl.pathname === "/") return home(request);
  if (!getSessionCookie(request)) {
    // Link da oferta (página de anúncios) sem sessão: cria a conta com a oferta.
    const oferta = request.nextUrl.pathname.match(/^\/app\/oferta\/([\w-]+)$/);
    if (oferta) return NextResponse.redirect(new URL(`/cadastrar?oferta=${oferta[1]}`, request.url));
    return NextResponse.redirect(new URL("/entrar", request.url));
  }
  return nativeApp(request) ?? NextResponse.next();
}

// App de celular (mobile/): sem páginas de compra dentro do app; e, no navegador do celular,
// a volta para o app depois de conectar uma rede (ver src/lib/native-app.ts).
function nativeApp(request: NextRequest) {
  if (request.method !== "GET") return null;
  const { pathname, search } = request.nextUrl;
  if (isNativeAppUA(request.headers.get("user-agent"))) {
    if (APP_PURCHASE_PATH.test(pathname)) return NextResponse.rewrite(new URL("/app/plano-no-app", request.url));
    return null;
  }
  if (request.cookies.get(APP_RETURN_COOKIE)) {
    const url = new URL("/api/app/voltar", request.url);
    url.searchParams.set("path", pathname + search);
    return NextResponse.redirect(url);
  }
  return null;
}

export const config = { matcher: ["/", "/app/:path*"] };
