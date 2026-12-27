"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { userMessageOf, withQuery } from "@/lib/action-result";
import { addApprover, removeApprover, setApprovalEnabled } from "@/lib/approvals";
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

// ---------- Aprovação do cliente (plano Agência) ----------

export async function setApprovalAction(formData: FormData) {
  const { workspace } = await requirePermission("companies", PAGE);
  const on = formData.get("enabled") === "on";
  const erro = await userMessageOf(() => setApprovalEnabled(workspace.id, String(formData.get("id")), on));
  revalidatePath(PAGE);
  redirect(withQuery(PAGE, { erro, ok: erro ? null : on ? "Aprovação ligada: os próximos posts desta empresa vão para o cliente aprovar." : "Aprovação desligada." }));
}

export async function addApproverAction(formData: FormData) {
  const { workspace } = await requirePermission("companies", PAGE);
  const erro = await userMessageOf(() => addApprover(workspace.id, String(formData.get("companyId")), {
    name: formData.get("name"), email: formData.get("email"), phone: formData.get("phone"),
  }));
  revalidatePath(PAGE);
  redirect(withQuery(PAGE, { erro, ok: erro ? null : "Aprovador cadastrado." }));
}

export async function removeApproverAction(formData: FormData) {
  const { workspace } = await requirePermission("companies", PAGE);
  const erro = await userMessageOf(() => removeApprover(workspace.id, String(formData.get("id"))));
  revalidatePath(PAGE);
  redirect(withQuery(PAGE, { erro, ok: erro ? null : "Aprovador removido." }));
}
