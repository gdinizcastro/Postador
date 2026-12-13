import crypto from "node:crypto";
import { cookies } from "next/headers";
import { decrypt, encrypt } from "./crypto";

// Estado do OAuth guardado num cookie criptografado (protege contra CSRF e
// lembra em qual empresa as contas devem ser salvas).
type OAuthState = { state: string; companyId: string; verifier?: string; exp: number };
const COOKIE = "postador_oauth";

export async function createOAuthState(companyId: string, verifier?: string) {
  const state = crypto.randomBytes(16).toString("hex");
  const payload: OAuthState = { state, companyId, verifier, exp: Date.now() + 10 * 60_000 };
  (await cookies()).set(COOKIE, encrypt(JSON.stringify(payload)), {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", maxAge: 600, path: "/",
  });
  return state;
}

export async function consumeOAuthState(state: string | null): Promise<OAuthState | null> {
  const jar = await cookies();
  const raw = jar.get(COOKIE)?.value;
  jar.delete(COOKIE);
  if (!raw || !state) return null;
  try {
    const p = JSON.parse(decrypt(raw)) as OAuthState;
    return p.state === state && p.exp > Date.now() ? p : null;
  } catch {
    return null;
  }
}
