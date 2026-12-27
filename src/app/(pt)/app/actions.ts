"use server";

import { redirect } from "next/navigation";
import { findVisibleCompany, requireWorkspace, setActiveCompanyCookie, setActiveWorkspaceCookie } from "@/lib/session";

// Troca a empresa ativa (seletor no topo). Ignora ids de outros workspaces ou de empresas não liberadas.
export async function selectCompany(formData: FormData) {
  const ctx = await requireWorkspace();
  const company = await findVisibleCompany(ctx, String(formData.get("companyId") ?? ""));
  if (company) await setActiveCompanyCookie(company.id);
}

// Troca a conta ativa (quem é de uma equipe e também tem conta própria). Só contas de que a pessoa faz parte.
export async function selectWorkspace(formData: FormData) {
  const { workspaces } = await requireWorkspace();
  const id = String(formData.get("workspaceId") ?? "");
  if (!workspaces.some((w) => w.id === id)) return;
  await setActiveWorkspaceCookie(id);
  await setActiveCompanyCookie(null);
  redirect("/app");
}
