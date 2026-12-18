"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { userMessageOf, withQuery } from "@/lib/action-result";
import { requirePermission, requireWorkspace, setActiveCompanyCookie, setActiveWorkspaceCookie } from "@/lib/session";
import { cancelInvitation, inviteMember, leaveWorkspace, removeMember, updateMember, type MemberAccessInput } from "@/lib/team";

const PAGE = "/app/equipe";

function done(erro: string | null, ok: string) {
  revalidatePath(PAGE);
  redirect(withQuery(PAGE, { erro, ok: erro ? null : ok }));
}

const accessOf = (f: FormData): MemberAccessInput => ({
  role: f.get("role"),
  allCompanies: f.get("all") === "on",
  companyIds: f.getAll("companyId"),
});

export async function inviteAction(f: FormData) {
  const { user, workspace } = await requirePermission("team", PAGE);
  const email = String(f.get("email") ?? "").trim();
  done(await userMessageOf(() => inviteMember(workspace.id, user, email, accessOf(f))), `Convite enviado para ${email}.`);
}

export async function cancelInviteAction(f: FormData) {
  const { workspace } = await requirePermission("team", PAGE);
  done(await userMessageOf(() => cancelInvitation(workspace.id, String(f.get("id")))), "Convite cancelado.");
}

export async function updateMemberAction(f: FormData) {
  const { workspace } = await requirePermission("team", PAGE);
  done(await userMessageOf(() => updateMember(workspace.id, String(f.get("id")), accessOf(f))), "Acesso atualizado.");
}

export async function removeMemberAction(f: FormData) {
  const { workspace } = await requirePermission("team", PAGE);
  done(await userMessageOf(() => removeMember(workspace.id, String(f.get("id")))), "Pessoa removida da equipe.");
}

// A própria pessoa sai da equipe e volta para a conta dela.
export async function leaveAction() {
  const { user, workspace, workspaces } = await requireWorkspace();
  const erro = await userMessageOf(() => leaveWorkspace(user.id, workspace.id));
  if (erro) done(erro, "");
  const own = workspaces.find((w) => w.id !== workspace.id);
  if (own) await setActiveWorkspaceCookie(own.id);
  await setActiveCompanyCookie(null);
  redirect(withQuery("/app", { ok: "Você saiu da equipe." }));
}
