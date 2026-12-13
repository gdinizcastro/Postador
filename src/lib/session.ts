import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "./auth";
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
