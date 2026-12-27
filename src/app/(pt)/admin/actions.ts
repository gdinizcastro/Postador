"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { withQuery } from "@/lib/action-result";
import { AdminError, adjustXCredits, adminCancelXRecharge, cancelSubscription, createUser, deleteUser, isAdminEmail, logAdmin, resetTwoFactor, setAutomationSuspended, setUserActive, setWorkspacePlan } from "@/lib/admin";
import { requireAdmin, setStepUpCookie } from "@/lib/admin-session";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatCredits } from "@/lib/x-credits-shared";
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
  if (!s.user.twoFactorEnabled) redirect("/admin");
  try {
    await auth.api.verifyTOTP({ body: { code: str(form, "code").replace(/\s/g, "") }, headers: await headers() });
  } catch {
    back("/admin/verificar", { erro: "Código inválido. Confira o app autenticador e tente de novo." });
  }
  await setStepUpCookie(s.user.id);
  await logAdmin(s.user.id, "entrar no painel");
  redirect("/admin");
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
  await run(`/admin/usuarios/${id}`, active ? "Conta reativada. Os posts retidos podem ser reenviados em Publicações (Tentar de novo)." : "Conta suspensa: ele não consegue entrar, nada é publicado e nenhum dado é apagado.",
    () => setUserActive(s.user.id, id, active));
}

export async function resetTwoFactorAction(form: FormData) {
  const s = await requireAdmin();
  const id = str(form, "userId");
  await run(`/admin/usuarios/${id}`, "Verificação em duas etapas desligada. A pessoa já pode entrar só com e-mail e senha.", async () => {
    if (form.get("confirmo") !== "on") throw new AdminError("Marque que você confirmou o pedido com o dono da conta.");
    await resetTwoFactor(s.user.id, id);
  });
}

export async function setPlanAction(form: FormData) {
  const s = await requireAdmin();
  const userId = str(form, "userId");
  // "PRO_AI" / "AGENCY" no formulário = plano pago Pro + IA / Agência.
  const choice = str(form, "plan");
  const paidTier = choice === "PRO_AI" || choice === "AGENCY" ? choice : "PRO";
  const plan = (choice === "PRO_AI" || choice === "AGENCY" ? "PRO" : choice) as Plan;
  const untilStr = str(form, "until");
  // Data do formulário (dia) vale até o fim do dia em Brasília.
  const until = untilStr ? new Date(`${untilStr}T23:59:59-03:00`) : null;
  await run(`/admin/usuarios/${userId}`, "Plano alterado.", async () => {
    if (!["TRIAL", "PRO", "FREE", "INACTIVE"].includes(plan)) throw new AdminError("Plano inválido.");
    await setWorkspacePlan(s.user.id, str(form, "workspaceId"), plan, until, paidTier);
  });
}

// Créditos do X: adicionar ou remover (botões da tela do usuário).
export async function adjustXCreditsAction(form: FormData) {
  const s = await requireAdmin();
  const remove = str(form, "op") === "remove";
  const credits = Math.abs(Number(str(form, "credits")));
  await run(`/admin/usuarios/${str(form, "userId")}`, `${remove ? "Você removeu" : "Você adicionou"} ${formatCredits(credits)} do X.`,
    () => adjustXCredits(s.user.id, str(form, "workspaceId"), remove ? -credits : credits, str(form, "note")));
}

// Atalho da tela Créditos do X: dá créditos à conta pelo e-mail do dono.
export async function grantXCreditsByEmailAction(form: FormData) {
  const s = await requireAdmin();
  const email = str(form, "email").toLowerCase();
  await run("/admin/creditos-x", `Créditos adicionados à conta de ${email}.`, async () => {
    const owner = await db.membership.findFirst({ where: { role: "OWNER", user: { email } }, orderBy: { createdAt: "asc" }, select: { workspaceId: true } });
    if (!owner) throw new AdminError("Nenhuma conta com esse e-mail.");
    await adjustXCredits(s.user.id, owner.workspaceId, Math.abs(Number(str(form, "credits"))), str(form, "note"));
  });
}

export async function cancelXRechargeAdminAction(form: FormData) {
  const s = await requireAdmin();
  await run(`/admin/usuarios/${str(form, "userId")}`, "Recarga mensal do X cancelada. Os créditos que já entraram continuam na conta.",
    () => adminCancelXRecharge(s.user.id, str(form, "workspaceId")));
}

export async function setAutomationSuspendedAction(form: FormData) {
  const s = await requireAdmin();
  const suspend = str(form, "suspend") === "1";
  await run(`/admin/usuarios/${str(form, "userId")}`, suspend ? "API e assistentes de IA suspensos nesta conta. O painel dela continua funcionando." : "API e assistentes de IA liberados nesta conta.",
    () => setAutomationSuspended(s.user.id, str(form, "workspaceId"), suspend));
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

// Manda ao usuário o mesmo e-mail de "esqueci a senha" (link que vale 1 hora). A senha nunca é mostrada.
export async function sendResetLinkAction(form: FormData) {
  const s = await requireAdmin();
  const id = str(form, "userId");
  const user = await db.user.findUnique({ where: { id }, select: { email: true } });
  if (!user) back("/admin/usuarios", { erro: "Usuário não encontrado." });
  await run(`/admin/usuarios/${id}`, `Link para criar uma senha nova enviado para ${user!.email} (vale 1 hora).`, async () => {
    await auth.api.requestPasswordReset({ body: { email: user!.email, redirectTo: "/redefinir-senha" } });
    await logAdmin(s.user.id, "reenviar senha", id, user!.email);
  });
}

// Entra na conta do usuário para ver um problema. Fica registrado; a sessão dura 1 hora e uma faixa
// no topo do painel do cliente mostra "acessando como ..." com o botão de voltar.
export async function impersonateAction(form: FormData) {
  const s = await requireAdmin();
  const id = str(form, "userId");
  const path = `/admin/usuarios/${id}`;
  const user = await db.user.findUnique({ where: { id }, select: { email: true, banned: true } });
  if (!user) back("/admin/usuarios", { erro: "Usuário não encontrado." });
  if (id === s.user.id || isAdminEmail(user!.email)) back(path, { erro: "Não dá para acessar a conta de um administrador." });
  try {
    await auth.api.impersonateUser({ body: { userId: id }, headers: await headers() });
  } catch (e) {
    console.error("[admin] falha ao acessar conta", e);
    back(path, { erro: "Não foi possível acessar a conta. Veja os registros do servidor." });
  }
  await logAdmin(s.user.id, "acessou a conta", id, user!.email);
  redirect("/app");
}
