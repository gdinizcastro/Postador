"use server";

import { findCompany } from "@/lib/companies";
import { requireWorkspace, setActiveCompanyCookie } from "@/lib/session";

// Troca a empresa ativa (seletor no topo). Ignora ids de outros workspaces.
export async function selectCompany(formData: FormData) {
  const { workspace } = await requireWorkspace();
  const company = await findCompany(workspace.id, String(formData.get("companyId") ?? ""));
  if (company) await setActiveCompanyCookie(company.id);
}
