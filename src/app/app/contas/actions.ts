"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { userMessageOf, withQuery } from "@/lib/action-result";
import { disconnectAccount } from "@/lib/companies";
import { requireWorkspace } from "@/lib/session";

export async function disconnectAccountAction(formData: FormData) {
  const { workspace } = await requireWorkspace();
  const erro = await userMessageOf(() => disconnectAccount(workspace.id, String(formData.get("id"))));
  revalidatePath("/app", "layout");
  redirect(withQuery("/app/contas", { erro, ok: erro ? null : "Conta desconectada." }));
}
