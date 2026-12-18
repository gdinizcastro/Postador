import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "./auth";
import { withQuery } from "./action-result";
import { db } from "./db";
import { effectiveRole } from "./session-role";
import { can, permissionMessage, seesAllCompanies, type Permission } from "./team-shared";
import type { Prisma } from "@/generated/prisma/client";
import type { Role } from "@/generated/prisma/enums";

// Usuário logado + workspace ativo. Redireciona para /entrar se não houver sessão.
export async function requireUser() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/entrar");
  return session.user;
}

// ---------- Conta ativa (quem é de uma equipe pode ter mais de uma) ----------
export const ACTIVE_WORKSPACE_COOKIE = "postador_conta";

export async function setActiveWorkspaceCookie(workspaceId: string) {
  (await cookies()).set(ACTIVE_WORKSPACE_COOKIE, workspaceId, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365,
  });
}

// Quais empresas a pessoa vê: todas, ou só as escolhidas pelo dono (Editor/Leitor).
export type CompanyAccess = { all: boolean; companyIds: string[] };


export async function requireWorkspace() {
  const user = await requireUser();
  const memberships = await db.membership.findMany({
    where: { userId: user.id },
    include: { workspace: true, companies: { select: { companyId: true } } },
    orderBy: { createdAt: "asc" },
  });
  if (!memberships.length) throw new Error("Usuário sem workspace");
  const wanted = (await cookies()).get(ACTIVE_WORKSPACE_COOKIE)?.value;
  const membership = memberships.find((m) => m.workspaceId === wanted) ?? memberships[0];
  const role = effectiveRole(membership.role, membership.workspace);
  const access: CompanyAccess = seesAllCompanies(role) || membership.allCompanies
    ? { all: true, companyIds: [] }
    : { all: false, companyIds: membership.companies.map((c) => c.companyId) };
  return {
    user, workspace: membership.workspace, role, membershipId: membership.id, access,
    // Outras contas a que a pessoa tem acesso (seletor de conta no menu).
    workspaces: memberships.map((m) => ({ id: m.workspaceId, name: m.workspace.name, role: m.role })),
  };
}

export type WorkspaceCtx = Awaited<ReturnType<typeof requireWorkspace>>;
type AccessCtx = { workspace: { id: string }; access: CompanyAccess };

// Filtro do Prisma para as empresas que a pessoa pode ver.
export function companyWhere(ctx: AccessCtx): Prisma.CompanyWhereInput {
  return { workspaceId: ctx.workspace.id, ...(ctx.access.all ? {} : { id: { in: ctx.access.companyIds } }) };
}

export const canSeeCompany = (ctx: AccessCtx, companyId: string) => ctx.access.all || ctx.access.companyIds.includes(companyId);

// Para server actions: confere o papel. Sem permissão, volta para `back` com a mensagem de erro.
export async function requirePermission(perm: Permission, back = "/app") {
  const ctx = await requireWorkspace();
  if (!can(ctx.role, perm)) redirect(withQuery(back, { erro: permissionMessage(perm) }));
  return ctx;
}

// Erro de permissão para ações que devolvem { error } em vez de redirecionar.
export function permissionError(ctx: { role: Role }, perm: Permission): string | null {
  return can(ctx.role, perm) ? null : permissionMessage(perm);
}

// Empresa do workspace que a pessoa pode ver, ou null.
export function findVisibleCompany(ctx: AccessCtx, companyId: string | null | undefined) {
  if (!companyId) return Promise.resolve(null);
  return db.company.findFirst({ where: { ...companyWhere(ctx), id: companyId } });
}

// Garante que a empresa pertence ao workspace do usuário (isolamento entre clientes).
export async function requireCompany(companyId: string) {
  const ctx = await requireWorkspace();
  const company = await findVisibleCompany(ctx, companyId);
  if (!company) redirect("/app");
  return { ...ctx, company };
}

// Confere se um post / ideia / conta de rede é de uma empresa que a pessoa pode ver.
export async function canSeePost(ctx: AccessCtx, postId: string) {
  return !!(await db.post.findFirst({ where: { id: postId, company: companyWhere(ctx) }, select: { id: true } }));
}
export async function canSeeIdea(ctx: AccessCtx, ideaId: string) {
  return !!(await db.idea.findFirst({ where: { id: ideaId, company: companyWhere(ctx) }, select: { id: true } }));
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

// Empresa escolhida no seletor; se o cookie estiver vazio ou inválido, usa a primeira que a pessoa vê.
export async function getActiveCompany(ctx: AccessCtx) {
  const id = (await cookies()).get(ACTIVE_COMPANY_COOKIE)?.value;
  const chosen = await findVisibleCompany(ctx, id);
  if (chosen) return chosen;
  return db.company.findFirst({ where: companyWhere(ctx), orderBy: { createdAt: "asc" } });
}

// Para páginas que precisam de uma empresa: sem nenhuma, manda criar a primeira.
export async function requireActiveCompany() {
  const ctx = await requireWorkspace();
  const company = await getActiveCompany(ctx);
  if (!company) redirect(can(ctx.role, "companies") ? "/app/empresas?primeira=1" : "/app?erro=Nenhuma+empresa+liberada+para+voc%C3%AA.+Fale+com+o+dono+da+conta.");
  return { ...ctx, company };
}

// Quando um administrador está dentro da conta do cliente ("acessar conta"): quem é o admin.
export async function getImpersonator() {
  const session = await auth.api.getSession({ headers: await headers() });
  const adminId = session?.session.impersonatedBy;
  if (!adminId) return null;
  return db.user.findUnique({ where: { id: adminId }, select: { id: true, email: true, name: true } });
}
