"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { withQuery } from "@/lib/action-result";
import { AdminError, cancelSubscription, createUser, deleteUser, logAdmin, setUserActive, setWorkspacePlan } from "@/lib/admin";
import { requireAdmin, setStepUpCookie } from "@/lib/admin-session";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import type { Plan } from "@/generated/prisma/enums";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const back = (path: string, params: Record<string, string>): never => redirect(withQuery(path, params));

// Roda a ação e volta para a tela com a mensagem (erro esperado vira ?erro=).
async function run(path: string, ok: string, fn: () => Promise<unknown>) {
  try {
    await fn();
  } catch (e) {
    if (e instanceof AdminError) back(path, { erro: e.message });
    console.error("[admin] falha", e);
    back(path, { erro: "Não foi possível concluir. Veja os registros do servidor." });
  }
  back(path, { ok });
}

// ---------- Verificação em duas etapas ----------

export async function verifyAdminCode(form: FormData) {
  const s = await requireAdmin({ step: false });
  if (!s.user.twoFactorEnabled) redirect("/admin/seguranca");
  try {
    await auth.api.verifyTOTP({ body: { code: str(form, "code").replace(/\s/g, "") }, headers: await headers() });
  } catch {
    back("/admin/verificar", { erro: "Código inválido. Confira o app autenticador e tente de novo." });
  }
  await setStepUpCookie(s.user.id);
  await logAdmin(s.user.id, "entrar no painel");
  redirect("/admin");
}

export type SetupResult = { ok: true; qr: string; secret: string; backupCodes: string[] } | { ok: false; error: string };

export async function startTwoFactor(_prev: SetupResult | null, form: FormData): Promise<SetupResult> {
  const s = await requireAdmin({ step: false });
  if (s.user.twoFactorEnabled) return { ok: false, error: "A verificação em duas etapas já está ativa." };
  try {
    const r = await auth.api.enableTwoFactor({ body: { password: String(form.get("password") ?? ""), method: "totp" }, headers: await headers() });
    if (r.method !== "totp") throw new Error("método inesperado");
    const secret = new URL(r.totpURI).searchParams.get("secret") ?? "";
    return { ok: true, qr: await QRCode.toDataURL(r.totpURI, { margin: 1, width: 220 }), secret, backupCodes: r.backupCodes };
  } catch {
    return { ok: false, error: "Senha incorreta. Se você entra só com Google, crie uma senha em Esqueci minha senha." };
  }
}

export async function finishTwoFactor(form: FormData) {
  const s = await requireAdmin({ step: false });
  try {
    // O primeiro código certo ativa a verificação em duas etapas (o Better Auth troca a sessão).
    await auth.api.verifyTOTP({ body: { code: str(form, "code").replace(/\s/g, "") }, headers: await headers() });
  } catch {
    back("/admin/seguranca", { erro: "Código inválido. Escaneie o QR Code de novo e digite o código atual." });
  }
  await setStepUpCookie(s.user.id);
  await logAdmin(s.user.id, "ativar verificação em duas etapas");
  redirect(withQuery("/admin", { ok: "Verificação em duas etapas ativada." }));
}

// ---------- Usuários ----------

export async function createUserAction(form: FormData) {
  const s = await requireAdmin();
  await run("/admin/usuarios", "Usuário criado com teste grátis.", () =>
    createUser(s.user.id, { name: str(form, "name"), email: str(form, "email"), password: String(form.get("password") ?? "") }));
}

export async function setActiveAction(form: FormData) {
  const s = await requireAdmin();
  const id = str(form, "userId");
  const active = str(form, "active") === "1";
  await run(`/admin/usuarios/${id}`, active ? "Usuário ativado." : "Usuário desativado: não consegue entrar e os posts ficam retidos.",
    () => setUserActive(s.user.id, id, active));
}

export async function setPlanAction(form: FormData) {
  const s = await requireAdmin();
  const userId = str(form, "userId");
  const plan = str(form, "plan") as Plan;
  const untilStr = str(form, "until");
  // Data do formulário (dia) vale até o fim do dia em Brasília.
  const until = untilStr ? new Date(`${untilStr}T23:59:59-03:00`) : null;
  await run(`/admin/usuarios/${userId}`, "Plano alterado.", async () => {
    if (!["TRIAL", "PRO", "INACTIVE"].includes(plan)) throw new AdminError("Plano inválido.");
    await setWorkspacePlan(s.user.id, str(form, "workspaceId"), plan, until);
  });
}

export async function cancelSubscriptionAction(form: FormData) {
  const s = await requireAdmin();
  const userId = str(form, "userId");
  await run(`/admin/usuarios/${userId}`, "Assinatura cancelada no Mercado Pago. O Pro continua até o fim do período pago.",
    () => cancelSubscription(s.user.id, str(form, "workspaceId")));
}

export async function deleteUserAction(form: FormData) {
  const s = await requireAdmin();
  const id = str(form, "userId");
  const user = await db.user.findUnique({ where: { id }, select: { email: true } });
  if (!user) back("/admin/usuarios", { erro: "Usuário não encontrado." });
  if (str(form, "confirm").toLowerCase() !== user!.email.toLowerCase())
    back(`/admin/usuarios/${id}`, { erro: "Para apagar, digite o e-mail do usuário exatamente." });
  await run("/admin/usuarios", `Usuário ${user!.email} apagado.`, () => deleteUser(s.user.id, id));
}
