"use server";

import { redirect } from "next/navigation";
import { withQuery } from "@/lib/action-result";
import { requireUser, setActiveCompanyCookie, setActiveWorkspaceCookie } from "@/lib/session";
import { acceptInvitation, TeamError } from "@/lib/team";

export async function acceptInviteAction(form: FormData) {
  const token = String(form.get("token") ?? "");
  const user = await requireUser();
  let workspaceId: string;
  try {
    workspaceId = await acceptInvitation(token, user);
  } catch (e) {
    if (e instanceof TeamError) redirect(withQuery(`/convite/${encodeURIComponent(token)}`, { erro: e.message }));
    throw e;
  }
  // Já abre o painel na conta da equipe.
  await setActiveWorkspaceCookie(workspaceId);
  await setActiveCompanyCookie(null);
  redirect(withQuery("/app", { ok: "Bem-vindo à equipe!" }));
}
