import { test } from "node:test";
import assert from "node:assert/strict";
import { isAuthError, reconnectHref } from "../src/lib/social/reconnect";

test("reconhece erros de token expirado ou inválido das redes", () => {
  for (const m of [
    "Refresh token is invalid or expired.",
    "invalid_grant: Token has been expired or revoked.",
    "Error validating access token: Session has expired on Thursday",
    "ExpiredToken: Token has expired",
    "access_token_invalid",
    "Falha ao renovar token do TikTok. Reconecte a conta.",
  ]) assert.equal(isAuthError(m), true, m);
  for (const m of ["Aspect ratio not supported", "HTTP 500", "spam_risk_too_many_posts"])
    assert.equal(isAuthError(m), false, m);
});

test("botão Reconectar leva ao login da rede na empresa da conta", () => {
  assert.equal(reconnectHref("INSTAGRAM", "c1"), "/api/connect/meta?empresa=c1");
  assert.equal(reconnectHref("TIKTOK", "c1"), "/api/connect/tiktok?empresa=c1");
  assert.equal(reconnectHref("BLUESKY", "c1"), "/app/contas");
});
