"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { withQuery } from "@/lib/action-result";
import { isAdminEmail, logAdmin } from "@/lib/admin";
import { clearStepUpCookie, setStepUpCookie } from "@/lib/admin-session";
import { auth } from "@/lib/auth";
import { getImpersonator, requireUser } from "@/lib/session";

// Verificação em duas etapas (app autenticador): opcional, cada pessoa liga e desliga em Meus dados.
export type SetupResult = { ok: true; qr: string; secret: string; backupCodes: string[] } | { ok: false; error: string };

const IMPERSONATING = "Você está acessando a conta de um cliente. Só ele pode mudar a verificação em duas etapas.";
const WRONG_PASSWORD = "Senha incorreta. Se você entra só com Google, crie uma senha em Esqueci minha senha.";

export async function startTwoFactor(_prev: SetupResult | null, form: FormData): Promise<SetupResult> {
  const user = await requireUser();
  if (await getImpersonator()) return { ok: false, error: IMPERSONATING };
  if (user.twoFactorEnabled) return { ok: false, error: "A verificação em duas etapas já está ativa. Atualize a página." };
  try {
    const r = await auth.api.enableTwoFactor({ body: { password: String(form.get("password") ?? ""), method: "totp" }, headers: await headers() });
    if (r.method !== "totp") throw new Error("método inesperado");
    const secret = new URL(r.totpURI).searchParams.get("secret") ?? "";
    return { ok: true, qr: await QRCode.toDataURL(r.totpURI, { margin: 1, width: 220 }), secret, backupCodes: r.backupCodes };
  } catch {
    return { ok: false, error: WRONG_PASSWORD };
  }
}

// Devolve a mensagem de erro sem sair da tela (o QR Code e os códigos de reserva continuam valendo).
export async function finishTwoFactor(_prev: string | null, form: FormData): Promise<string | null> {
  const user = await requireUser();
  if (await getImpersonator()) return IMPERSONATING;
  try {
    // O primeiro código certo ativa a verificação em duas etapas (o Better Auth troca a sessão).
    await auth.api.verifyTOTP({ body: { code: String(form.get("code") ?? "").replace(/\s/g, "") }, headers: await headers() });
  } catch {
    return "Código inválido. Digite o código que aparece agora no app.";
  }
  if (isAdminEmail(user.email)) {
    await setStepUpCookie(user.id);
    await logAdmin(user.id, "ativar verificação em duas etapas");
  }
  redirect(withQuery("/app/conta", { ok: "Verificação em duas etapas ativada." }));
}

export async function disableTwoFactor(_prev: string | null, form: FormData): Promise<string | null> {
  const user = await requireUser();
  if (await getImpersonator()) return IMPERSONATING;
  try {
    await auth.api.disableTwoFactor({ body: { password: String(form.get("password") ?? "") }, headers: await headers() });
  } catch {
    return WRONG_PASSWORD;
  }
  if (isAdminEmail(user.email)) {
    await clearStepUpCookie();
    await logAdmin(user.id, "desativar verificação em duas etapas");
  }
  redirect(withQuery("/app/conta", { ok: "Verificação em duas etapas desativada." }));
}
