// Partes do app de celular que o proxy também usa (sem acesso ao banco). Ver native-app.ts.

// O app acrescenta isto ao User-Agent (mobile/capacitor.config.json → appendUserAgent).
export const APP_UA_MARK = "PostadorApp/";
export const isNativeAppUA = (ua: string | null | undefined) => !!ua && ua.includes(APP_UA_MARK);

// Cookie do navegador: "quando a conexão terminar, volte para o app".
export const APP_RETURN_COOKIE = "postador_volta_app";
export const APP_RETURN_MAX_AGE = 15 * 60;

// Só caminhos do próprio site (nada de //outro-site ou https://...).
export function safePath(raw: string | null | undefined, fallback = "/app") {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\")) return fallback;
  return raw;
}

// Páginas de compra (plano, checkout, oferta): não aparecem no app (regra de pagamentos da Play Store).
export const APP_PURCHASE_PATH = /^\/app\/(plano|checkout|oferta|obrigado)(\/|$)/;
