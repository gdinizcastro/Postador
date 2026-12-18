"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { userMessageOf, withQuery } from "@/lib/action-result";
import { createCompany, deleteCompany, renameCompany } from "@/lib/companies";
import { getActiveCompany, requirePermission, setActiveCompanyCookie } from "@/lib/session";

const PAGE = "/app/empresas";

export async function createCompanyAction(formData: FormData) {
  const { workspace } = await requirePermission("companies", PAGE);
  let createdId: string | null = null;
  const erro = await userMessageOf(async () => {
    createdId = (await createCompany(workspace.id, formData.get("name"))).id;
  });
  if (createdId) await setActiveCompanyCookie(createdId); // a nova empresa já fica selecionada
  revalidatePath("/app", "layout");
  redirect(withQuery(PAGE, { erro, ok: erro ? null : "Empresa criada." }));
}

export async function renameCompanyAction(formData: FormData) {
  const { workspace } = await requirePermission("companies", PAGE);
  const erro = await userMessageOf(() => renameCompany(workspace.id, String(formData.get("id")), formData.get("name")));
  revalidatePath("/app", "layout");
  redirect(withQuery(PAGE, { erro, ok: erro ? null : "Nome atualizado." }));
}

export async function deleteCompanyAction(formData: FormData) {
  const ctx = await requirePermission("companies", PAGE);
  const { workspace } = ctx;
  const id = String(formData.get("id"));
  const erro = await userMessageOf(() => deleteCompany(workspace.id, id));
  const active = await getActiveCompany(ctx);
  await setActiveCompanyCookie(active?.id ?? null);
  revalidatePath("/app", "layout");
  redirect(withQuery(PAGE, { erro, ok: erro ? null : "Empresa excluída." }));
}
