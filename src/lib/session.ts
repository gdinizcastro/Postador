import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "./auth";
import { findCompany } from "./companies";
import { db } from "./db";

// Usuário logado + workspace ativo. Redireciona para /entrar se não houver sessão.
export async function requireUser() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/entrar");
  return session.user;
}

export async function requireWorkspace() {
  const user = await requireUser();
  // MVP: um workspace por usuário (o primeiro). Seletor de workspace pode vir depois.
  const membership = await db.membership.findFirst({
    where: { userId: user.id },
    include: { workspace: true },
    orderBy: { createdAt: "asc" },
  });
  if (!membership) throw new Error("Usuário sem workspace");
  return { user, workspace: membership.workspace, role: membership.role };
}

// Garante que a empresa pertence ao workspace do usuário (isolamento entre clientes).
export async function requireCompany(companyId: string) {
  const ctx = await requireWorkspace();
  const company = await db.company.findFirst({ where: { id: companyId, workspaceId: ctx.workspace.id } });
  if (!company) redirect("/app");
  return { ...ctx, company };
}

// ---------- Empresa ativa (seletor no topo) ----------
// Guardada num cookie só com o id; sempre revalidada contra o workspace do usuário.
export const ACTIVE_COMPANY_COOKIE = "postador_empresa";

export async function setActiveCompanyCookie(companyId: string | null) {
  const jar = await cookies();
  if (!companyId) return jar.delete(ACTIVE_COMPANY_COOKIE);
  jar.set(ACTIVE_COMPANY_COOKIE, companyId, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365,
  });
}

// Empresa escolhida no seletor; se o cookie estiver vazio ou inválido, usa a primeira.
export async function getActiveCompany(workspaceId: string) {
  const id = (await cookies()).get(ACTIVE_COMPANY_COOKIE)?.value;
  const chosen = await findCompany(workspaceId, id);
  if (chosen) return chosen;
  return db.company.findFirst({ where: { workspaceId }, orderBy: { createdAt: "asc" } });
}

// Para páginas que precisam de uma empresa: sem nenhuma, manda criar a primeira.
export async function requireActiveCompany() {
  const ctx = await requireWorkspace();
  const company = await getActiveCompany(ctx.workspace.id);
  if (!company) redirect("/app/empresas?primeira=1");
  return { ...ctx, company };
}

// Quando um administrador está dentro da conta do cliente ("acessar conta"): quem é o admin.
export async function getImpersonator() {
  const session = await auth.api.getSession({ headers: await headers() });
  const adminId = session?.session.impersonatedBy;
  if (!adminId) return null;
  return db.user.findUnique({ where: { id: adminId }, select: { id: true, email: true, name: true } });
}
