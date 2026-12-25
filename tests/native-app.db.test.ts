// App de celular: token de uso único entre o app e o navegador, preso ao segredo do app no login com Google.
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { after, test } from "node:test";
import { auth } from "@/lib/auth";
import { APP_PURCHASE_PATH, appIntentUrl, appReturnUrl, bindTokenToApp, checkAppBinding, createOneTimeToken, isChallenge, isNativeAppUA, redeemOneTimeToken, safePath } from "@/lib/native-app";
import { cleanup, TEST_EMAIL_DOMAIN } from "./helpers";

after(cleanup);

async function signedIn() {
  const email = `${crypto.randomUUID()}${TEST_EMAIL_DOMAIN}`;
  const res = await auth.api.signUpEmail({ body: { email, password: "senha-forte-123", name: "Teste" }, returnHeaders: true });
  const cookie = res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  return new Headers({ cookie });
}

test("só caminhos do próprio site; marca do app no User-Agent; páginas de compra", () => {
  assert.equal(safePath("/api/connect/meta?empresa=1"), "/api/connect/meta?empresa=1");
  assert.equal(safePath("//evil.com"), "/app");
  assert.equal(safePath("https://evil.com"), "/app");
  assert.equal(safePath("/\\evil.com"), "/app");
  assert.equal(safePath(null), "/app");
  assert.ok(isNativeAppUA("Mozilla/5.0 (Linux; Android 15; wv) Chrome/131 Mobile PostadorApp/1.1"));
  assert.ok(!isNativeAppUA("Mozilla/5.0 Chrome/131"));
  for (const p of ["/app/plano", "/app/plano/creditos-x", "/app/checkout", "/app/oferta/abc", "/app/obrigado"]) assert.ok(APP_PURCHASE_PATH.test(p), p);
  for (const p of ["/app", "/app/plano-no-app", "/app/planos-x", "/app/conta"]) assert.ok(!APP_PURCHASE_PATH.test(p), p);
  const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
  assert.equal(appReturnUrl("abrir", { path: "/app/contas" }, IPHONE), "postador://abrir?path=%2Fapp%2Fcontas");
  assert.ok(appReturnUrl("abrir", { path: "/app" }, "Mozilla/5.0 (Linux; Android 15) Chrome/131 Mobile").startsWith("intent://"));
  assert.equal(appIntentUrl("abrir", { path: "/app/contas?ok=1" }), "intent://abrir?path=%2Fapp%2Fcontas%3Fok%3D1#Intent;scheme=postador;package=site.postador.app;end");
});

test("token de uso único: vale uma vez só", async () => {
  const headers = await signedIn();
  const token = await createOneTimeToken(headers);
  assert.ok(token.length >= 32);
  assert.equal(await redeemOneTimeToken(token, new Headers()), true);
  assert.equal(await redeemOneTimeToken(token, new Headers()), false);
  assert.equal(await redeemOneTimeToken("inventado", new Headers()), false);
});

test("login com Google no app: o token só vale com o segredo do app", async () => {
  const headers = await signedIn();
  const verifier = crypto.randomBytes(32).toString("base64url");
  const challenge = crypto.createHash("sha256").update(verifier).digest("base64url");
  assert.ok(isChallenge(challenge));
  assert.ok(!isChallenge("curto"));

  const token = await createOneTimeToken(headers);
  await bindTokenToApp(token, challenge);
  assert.equal(await checkAppBinding(token, crypto.randomBytes(32).toString("base64url")), false, "segredo errado");
  assert.equal(await checkAppBinding(token, verifier), false, "a ligação é apagada na primeira tentativa");

  const token2 = await createOneTimeToken(headers);
  await bindTokenToApp(token2, challenge);
  assert.equal(await checkAppBinding(token2, verifier), true);
  assert.equal(await checkAppBinding("sem-ligacao", verifier), false);
});
