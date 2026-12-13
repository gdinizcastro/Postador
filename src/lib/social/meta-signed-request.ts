import crypto from "node:crypto";

// signed_request da Meta: base64url(assinatura).base64url(json), HMAC-SHA256 com o
// App Secret. Usado nos callbacks de desautorização e de exclusão de dados.
// https://developers.facebook.com/docs/facebook-login/guides/advanced/manual-flow#checktoken
export type MetaSignedRequest = { user_id: string; algorithm: string; issued_at?: number };

export function parseMetaSignedRequest(signed: string | null | undefined, appSecret: string): MetaSignedRequest | null {
  if (!signed || !appSecret) return null;
  const [sigPart, payloadPart, extra] = signed.split(".");
  if (!sigPart || !payloadPart || extra !== undefined) return null;
  const expected = crypto.createHmac("sha256", appSecret).update(payloadPart).digest();
  const given = Buffer.from(sigPart, "base64url");
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return null;
  try {
    const data = JSON.parse(Buffer.from(payloadPart, "base64url").toString("utf8"));
    if (String(data.algorithm).toUpperCase() !== "HMAC-SHA256" || !data.user_id) return null;
    return { ...data, user_id: String(data.user_id) };
  } catch {
    return null;
  }
}

// Só para testes: gera um signed_request válido.
export function signMetaRequest(payload: object, appSecret: string): string {
  const p = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto.createHmac("sha256", appSecret).update(p).digest("base64url");
  return `${sig}.${p}`;
}
