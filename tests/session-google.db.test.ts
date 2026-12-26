// "Manter-me conectado" no login com Google: a escolha feita antes de ir ao Google vale na volta.
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { after, test } from "node:test";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { cleanup, mockFetch, restoreFetch, TEST_EMAIL_DOMAIN } from "./helpers";

after(async () => { restoreFetch(); await cleanup(); });

const b64 = (v: unknown) => Buffer.from(JSON.stringify(v)).toString("base64url");
const cookieHeader = (res: Response) => res.headers.getSetCookie().filter((c) => !/Max-Age=0/i.test(c)).map((c) => c.split(";")[0]).join("; ");

async function googleLogin(remember: boolean, cookieBefore = "") {
  const origin = new URL(String(auth.options.baseURL)).origin;
  const email = `${crypto.randomUUID()}${TEST_EMAIL_DOMAIN}`;
  const now = Math.floor(Date.now() / 1000);
  const idToken = `${b64({ alg: "RS256", kid: "k" })}.${b64({ sub: crypto.randomUUID(), email, email_verified: true, name: "Teste", aud: "google-teste", iss: "https://accounts.google.com", iat: now, exp: now + 600 })}.x`;
  mockFetch([[/oauth2\.googleapis\.com\/token/, () => ({ access_token: "a", id_token: idToken, token_type: "Bearer", expires_in: 3600 })], [/.*/, () => ({})]]);
  const start = await auth.handler(new Request(`${origin}/api/auth/sign-in/social`, {
    method: "POST", headers: { origin, "content-type": "application/json", cookie: cookieBefore },
    body: JSON.stringify({ provider: "google", callbackURL: "/app", additionalData: { remember } }),
  }));
  assert.equal(start.status, 200);
  const state = new URL((await start.json()).url).searchParams.get("state")!;
  const back = await auth.handler(new Request(`${origin}/api/auth/callback/google?code=c&state=${state}`, { headers: { cookie: cookieHeader(start) } }));
  assert.equal(back.headers.get("location"), "/app");
  const session = await db.session.findFirstOrThrow({ where: { user: { email } } });
  return {
    days: Math.round((session.expiresAt.getTime() - Date.now()) / 86_400_000),
    cookie: back.headers.getSetCookie().find((c) => c.split("=")[0].endsWith("session_token"))!,
    start,
  };
}

test("Google com a caixa marcada: 400 dias", async () => {
  const r = await googleLogin(true);
  assert.equal(r.days, 400);
  assert.match(r.cookie, /Max-Age=34560000/);
});

test("Google com a caixa desmarcada: 1 dia e cookie só até fechar o navegador", async () => {
  const r = await googleLogin(false);
  assert.equal(r.days, 1);
  assert.doesNotMatch(r.cookie, /Max-Age|Expires/i);
  // Marcar a caixa depois apaga a escolha anterior.
  const again = await googleLogin(true, cookieHeader(r.start));
  assert.equal(again.days, 400);
});
