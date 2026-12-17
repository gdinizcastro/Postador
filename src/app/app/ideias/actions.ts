"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { userMessageOf, withQuery } from "@/lib/action-result";
import { createIdea, deleteIdea, moveIdea, updateIdea } from "@/lib/ideas";
import { requireActiveCompany, requireWorkspace } from "@/lib/session";

const PAGE = "/app/ideias";

function done(erro: string | null, ok?: string) {
  revalidatePath(PAGE);
  redirect(withQuery(PAGE, { erro, ok: erro ? null : ok }));
}

export async function createIdeaAction(formData: FormData) {
  const { workspace, company } = await requireActiveCompany();
  done(await userMessageOf(() => createIdea(workspace.id, company.id, formData.get("text"), formData.get("color"))), "Ideia adicionada.");
}

export async function updateIdeaAction(formData: FormData) {
  const { workspace } = await requireWorkspace();
  done(await userMessageOf(() => updateIdea(workspace.id, String(formData.get("id")), formData.get("text"), formData.get("color"))), "Ideia atualizada.");
}

export async function moveIdeaAction(formData: FormData) {
  const { workspace } = await requireWorkspace();
  const dir = formData.get("dir") === "down" ? "down" : "up";
  done(await userMessageOf(() => moveIdea(workspace.id, String(formData.get("id")), dir)));
}

export async function deleteIdeaAction(formData: FormData) {
  const { workspace } = await requireWorkspace();
  done(await userMessageOf(() => deleteIdea(workspace.id, String(formData.get("id")))), "Ideia apagada.");
}
