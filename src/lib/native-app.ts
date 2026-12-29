import crypto from "node:crypto";
import { cookies } from "next/headers";
import { auth } from "./auth";
import { db } from "./db";
import { APP_RETURN_COOKIE } from "./native-app-shared";
export * from "./native-app-shared";

// App do Postador para celular (mobile/). O app é o painel do site dentro de uma tela própria (WebView).
// Duas coisas não funcionam dentro de WebView e passam pelo navegador do celular (Chrome Custom Tab):
// - "Entrar com Google": o Google bloqueia login dentro de apps;
// - conexão das redes (Facebook/Instagram etc.): a Meta e outras redes também bloqueiam.
// A sessão vai de um lado para o outro com um token de uso único (plugin oneTimeToken, 3 minutos).

const PACKAGE = "site.postador.app";

// Endereço que abre o app pelo Chrome (postador://<host>?...).
// No iPhone (ASWebAuthenticationSession) é o próprio postador://, que o app recebe ao fechar a janela.
export function appReturnUrl(host: "entrar" | "abrir", params: Record<string, string>, userAgent: string | null) {
  return isIOS(userAgent) ? `postador://${host}?${new URLSearchParams(params)}` : appIntentUrl(host, params);
}
const isIOS = (ua: string | null) => !!ua && (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && /Mobile/.test(ua)));

export function appIntentUrl(host: "entrar" | "abrir", params: Record<string, string>) {
  const q = new URLSearchParams(params).toString();
  return `intent://${host}?${q}#Intent;scheme=postador;package=${PACKAGE};end`;
}

export async function createOneTimeToken(headers: Headers) {
  const { token } = await auth.api.generateOneTimeToken({ headers });
  return token;
}

// Valida o token e grava o cookie de sessão nesta resposta (nextCookies). Devolve false se não valer.
export async function redeemOneTimeToken(token: string, headers: Headers) {
  try {
    await auth.api.verifyOneTimeToken({ body: { token }, headers });
    return true;
  } catch {
    return false;
  }
}

// Login com Google: o token volta para o app pelo sistema (postador://entrar), onde outro app poderia
// tentar pegá-lo. Por isso ele fica preso a um segredo que só o app conhece (como no PKCE):
// o app manda sha256(segredo) ao começar e mostra o segredo ao usar o token.
const sha256 = (v: string) => crypto.createHash("sha256").update(v).digest("base64url");
const bindingId = (token: string) => `app-pkce:${sha256(token)}`;
export const isChallenge = (c: string | null): c is string => !!c && /^[A-Za-z0-9_-]{43}$/.test(c);

export async function bindTokenToApp(token: string, challenge: string) {
  await db.verification.create({
    data: { id: crypto.randomUUID(), identifier: bindingId(token), value: challenge, expiresAt: new Date(Date.now() + 3 * 60_000) },
  });
}

export async function checkAppBinding(token: string, verifier: string) {
  const row = await db.verification.findFirst({ where: { identifier: bindingId(token) } });
  if (!row) return false;
  await db.verification.deleteMany({ where: { identifier: bindingId(token) } });
  const ok = row.expiresAt > new Date() && verifier.length >= 43 && verifier.length <= 128;
  return ok && crypto.timingSafeEqual(Buffer.from(sha256(verifier)), Buffer.from(row.value));
}

// No navegador do celular: devolve a pessoa ao app, na página `path` do painel.
export async function returnToApp(path: string, userAgent: string | null) {
  (await cookies()).delete(APP_RETURN_COOKIE);
  return backToAppPage(appReturnUrl("abrir", { path }, userAgent), "Pronto!");
}

// Página simples que leva de volta ao app (com botão, caso o Chrome não abra sozinho).
export function backToAppPage(intentUrl: string, title: string) {
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Postador</title>
<style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;font-family:system-ui,sans-serif;text-align:center;padding:24px;box-sizing:border-box}h1{font-size:20px}a{display:inline-block;margin-top:12px;background:#111;color:#fff;text-decoration:none;padding:14px 26px;border-radius:12px;font-weight:600}</style></head>
<body><div><h1>${esc(title)}</h1><p>Voltando para o app do Postador…</p><a id="v" href="${esc(intentUrl)}">Voltar para o app</a></div>
<script>setTimeout(function(){location.href=document.getElementById("v").href},150)</script></body></html>`;
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "referrer-policy": "no-referrer" } });
}
