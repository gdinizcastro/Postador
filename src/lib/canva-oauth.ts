import crypto from "node:crypto";
import { cookies } from "next/headers";
import { decrypt, encrypt } from "./crypto";
import { db } from "./db";

// Estado do OAuth do Canva num cookie criptografado (contra CSRF). Guarda o verificador do PKCE e,
// quando a conexão começou por um "Editar no Canva", o rascunho para seguir direto para o editor.
type CanvaOAuthState = { state: string; verifier: string; draftId?: string; back: string; exp: number };
const COOKIE = "postador_canva_oauth";

export async function createCanvaOAuthState(verifier: string, back: string, draftId?: string) {
  const state = crypto.randomBytes(16).toString("hex");
  const payload: CanvaOAuthState = { state, verifier, draftId, back, exp: Date.now() + 10 * 60_000 };
  (await cookies()).set(COOKIE, encrypt(JSON.stringify(payload)), {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", maxAge: 600, path: "/",
  });
  return state;
}

export async function consumeCanvaOAuthState(state: string | null): Promise<CanvaOAuthState | null> {
  const jar = await cookies();
  const raw = jar.get(COOKIE)?.value;
  jar.delete(COOKIE);
  if (!raw || !state) return null;
  try {
    const p = JSON.parse(decrypt(raw)) as CanvaOAuthState;
    return p.state === state && p.exp > Date.now() ? p : null;
  } catch {
    return null;
  }
}

// Conexão começada no app de celular: ela roda no navegador do celular, e o Canva pode devolver a pessoa
// num navegador sem este cookie nem sessão. Por isso o estado fica no banco, preso à pessoa que começou,
// e a marca no `state` diz ao retorno que ele é do app.
type CanvaAppState = { userId: string; verifier: string; draftId?: string; back: string };
const APP_STATE = "app.";
const appStateId = (state: string) => `canva-oauth:${state}`;
export const isAppOAuthState = (state: string | null): state is string => !!state?.startsWith(APP_STATE);

export async function createCanvaAppState(payload: CanvaAppState) {
  const state = APP_STATE + crypto.randomBytes(16).toString("hex");
  await db.verification.create({
    data: {
      id: crypto.randomUUID(), identifier: appStateId(state), value: encrypt(JSON.stringify(payload)),
      expiresAt: new Date(Date.now() + 10 * 60_000),
    },
  });
  return state;
}

// Só lê; quem usa apaga com consumeCanvaAppState.
export async function readCanvaAppState(state: string): Promise<CanvaAppState | null> {
  const row = await db.verification.findFirst({ where: { identifier: appStateId(state), expiresAt: { gt: new Date() } } });
  return row ? (JSON.parse(decrypt(row.value)) as CanvaAppState) : null;
}

// Vale uma vez: false se outro pedido já usou.
export const consumeCanvaAppState = async (state: string) =>
  (await db.verification.deleteMany({ where: { identifier: appStateId(state) } })).count === 1;

// Só caminhos internos do painel (evita redirecionar para fora do site).
export const safeBack = (v: string | null | undefined, fallback = "/app/conta") =>
  v && v.startsWith("/app") && !v.startsWith("//") ? v : fallback;

// Acrescenta ?ok= / ?erro= a um caminho que pode já ter parâmetros.
export function addParams(path: string, params: Record<string, string | null | undefined>) {
  const u = new URL(path, "http://local");
  for (const [k, v] of Object.entries(params)) if (v) u.searchParams.set(k, v);
  return u.pathname + u.search;
}
