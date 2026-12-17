import "server-only";
import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { isAdminEmail, STEP_UP_HOURS, stepUpValid, stepUpValue } from "./admin";
import { auth } from "./auth";
import { db } from "./db";

// Acesso ao painel de administração (/admin):
// 1. logado com um e-mail de ADMIN_EMAILS (os demais veem "página não encontrada");
// 2. verificação em duas etapas (app autenticador) ativa na conta;
// 3. código do app confirmado neste navegador nas últimas 12 horas (cookie assinado com o id do
//    usuário, só para /admin; o Better Auth troca a sessão ao ativar a verificação).
// O passo 3 vale mesmo para quem entrou com Google, que não passa pela verificação do login.
const COOKIE = "postador_admin";
const MAX_AGE = STEP_UP_HOURS * 3600;

export async function getAdminSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/entrar?proximo=/admin");
  if (!isAdminEmail(session.user.email) || session.user.banned) notFound();
  return session;
}

// Para páginas e ações do painel. `step: false` só nas telas de configurar e confirmar o código.
export async function requireAdmin({ step = true } = {}) {
  const session = await getAdminSession();
  if (!step) return session;
  if (!session.user.twoFactorEnabled) redirect("/admin/seguranca");
  const ok = stepUpValid((await cookies()).get(COOKIE)?.value, session.user.id);
  if (!ok) redirect("/admin/verificar");
  // O Better Auth só deixa "acessar conta" quem tem o papel admin; o papel acompanha ADMIN_EMAILS.
  if (session.user.role !== "admin") await db.user.update({ where: { id: session.user.id }, data: { role: "admin" } });
  return session;
}

export async function setStepUpCookie(userId: string) {
  (await cookies()).set(COOKIE, stepUpValue(userId), {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/admin", maxAge: MAX_AGE,
  });
}

export async function clearStepUpCookie() {
  (await cookies()).delete({ name: COOKIE, path: "/admin" });
}
