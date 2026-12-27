"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { userMessageOf, withQuery } from "@/lib/action-result";
import { connectDiscoveredAccounts, disconnectAccount, setPinterestBoard } from "@/lib/companies";
import { limitsOf } from "@/lib/plans";
import { blueskyLogin } from "@/lib/social/bluesky";
import { getActiveCompany, requirePermission } from "@/lib/session";

const PAGE = "/app/contas";

export async function disconnectAccountAction(formData: FormData) {
  const { workspace } = await requirePermission("companies", PAGE);
  const erro = await userMessageOf(() => disconnectAccount(workspace.id, String(formData.get("id"))));
  revalidatePath("/app", "layout");
  redirect(withQuery("/app/contas", { erro, ok: erro ? null : "Conta desconectada." }));
}

// Bluesky não usa OAuth aqui: a pessoa informa o usuário e uma senha de app.
export async function connectBlueskyAction(formData: FormData) {
  const ctx = await requirePermission("companies", PAGE);
  const { workspace } = ctx;
  const company = await getActiveCompany(ctx);
  if (!company) redirect("/app/empresas?primeira=1");
  const plan = limitsOf(workspace);
  if (!plan.platforms.includes("BLUESKY"))
    redirect(withQuery("/app/contas", { erro: `Bluesky não está disponível no plano ${plan.label}.` }));

  let result: Awaited<ReturnType<typeof connectDiscoveredAccounts>>;
  try {
    const found = await blueskyLogin(String(formData.get("handle") ?? ""), String(formData.get("appPassword") ?? ""));
    result = await connectDiscoveredAccounts(workspace.id, company.id, [found]);
  } catch (e) {
    console.error("[connect:bluesky]", e);
    redirect(withQuery("/app/contas", { erro: `Não foi possível conectar o Bluesky: ${(e as Error).message}` }));
  }
  revalidatePath("/app", "layout");
  const skipped = result.skipped.map((s) => `${s.account.name} (${s.reason})`).join(" ");
  redirect(withQuery("/app/contas", skipped
    ? { erro: `Não conectada: ${skipped}` }
    : { ok: `1 conta conectada: ${result.accepted[0].name}.` }));
}

// Pinterest: troca a pasta onde os pins desta conta são criados.
export async function setPinterestBoardAction(formData: FormData) {
  const { workspace } = await requirePermission("companies", PAGE);
  let name = "";
  const erro = await userMessageOf(async () => {
    name = (await setPinterestBoard(workspace.id, String(formData.get("id")), String(formData.get("boardId")))).name;
  }).catch((e: Error) => `Não foi possível trocar a pasta: ${e.message}`);
  revalidatePath("/app/contas");
  redirect(withQuery("/app/contas", { erro, ok: erro ? null : `Pinterest: os pins vão para a pasta "${name}".` }));
}
