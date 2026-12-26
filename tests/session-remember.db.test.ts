// "Manter-me conectado": duração da sessão, renovação e escolha no login com Google.
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { after, test } from "node:test";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { SESSION_MAX_AGE } from "@/lib/session-age";
import { cleanup, TEST_EMAIL_DOMAIN } from "./helpers";

after(cleanup);

const DAY = 86_400_000;
const password = "senha-forte-123";
const base = new URL(String(auth.options.baseURL));
const days = (d: Date) => Math.round((d.getTime() - Date.now()) / DAY);
const find = (res: Response, name: string) => res.headers.getSetCookie().find((c) => c.split("=")[0].endsWith(name));
const cookieHeader = (res: Response) => res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
const call = (path: string, method: string, body?: unknown, cookie = "") =>
  auth.handler(new Request(new URL(`/api/auth${path}`, base), {
    method, headers: { origin: base.origin, cookie, ...(body ? { "content-type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  }));

async function login(rememberMe: boolean) {
  const email = `${crypto.randomUUID()}${TEST_EMAIL_DOMAIN}`;
  const { user } = await auth.api.signUpEmail({ body: { email, password, name: "Teste" } });
  await db.session.deleteMany({ where: { userId: user.id } });
  const res = await call("/sign-in/email", "POST", { email, password, rememberMe });
  assert.equal(res.status, 200);
  return { res, userId: user.id, session: await db.session.findFirstOrThrow({ where: { userId: user.id } }) };
}

test("marcado: 400 dias no banco e no cookie", async () => {
  const { res, session } = await login(true);
  assert.equal(days(session.expiresAt), 400);
  assert.match(find(res, "session_token")!, new RegExp(`Max-Age=${SESSION_MAX_AGE}`));
});

test("desmarcado: cookie some ao fechar o navegador, 1 dia no banco e sem renovar", async () => {
  const { res, session } = await login(false);
  assert.equal(days(session.expiresAt), 1);
  assert.doesNotMatch(find(res, "session_token")!, /Max-Age|Expires/i);
  await call("/get-session", "POST", undefined, cookieHeader(res));
  assert.equal(days((await db.session.findUniqueOrThrow({ where: { id: session.id } })).expiresAt), 1);
});

test("renovação: a página só lê; o POST do painel renova banco e cookie juntos (inclusive sessões antigas de 7 dias)", async () => {
  const { res, session } = await login(true);
  await db.session.update({ where: { id: session.id }, data: { expiresAt: new Date(Date.now() + 5 * DAY) } });
  const cookie = cookieHeader(res);
  assert.ok(await auth.api.getSession({ headers: new Headers({ cookie }) }));
  assert.equal(days((await db.session.findUniqueOrThrow({ where: { id: session.id } })).expiresAt), 5);
  const renewed = await call("/get-session", "POST", undefined, cookie);
  assert.match(find(renewed, "session_token")!, new RegExp(`Max-Age=${SESSION_MAX_AGE}`));
  assert.equal(days((await db.session.findUniqueOrThrow({ where: { id: session.id } })).expiresAt), 400);
});
