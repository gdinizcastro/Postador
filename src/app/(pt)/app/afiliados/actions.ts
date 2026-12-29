"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { AffiliateFormState } from "@/components/affiliates/AffiliateForm";
import { withQuery } from "@/lib/action-result";
import { AffiliateError, changeCode, joinProgram, updateAffiliate } from "@/lib/affiliates";
import { requireUser } from "@/lib/session";

const PAGE = "/app/afiliados";
const str = (f: FormData, k: string) => String(f.get(k) ?? "");
const fields = (f: FormData) => ({ fullName: str(f, "fullName"), document: str(f, "document"), pixKey: str(f, "pixKey") });

async function run(fn: () => Promise<unknown>): Promise<string | null> {
  try {
    await fn();
    return null;
  } catch (e) {
    if (e instanceof AffiliateError) return e.message;
    throw e;
  }
}

export async function joinAction(_prev: AffiliateFormState, form: FormData): Promise<AffiliateFormState> {
  const user = await requireUser();
  const error = await run(() => joinProgram(user, { ...fields(form), accepted: form.get("accepted") === "on" }));
  if (error) return { error };
  redirect(withQuery(PAGE, { ok: "Pronto! Seu link de afiliado já está valendo." }));
}

export async function updateAction(_prev: AffiliateFormState, form: FormData): Promise<AffiliateFormState> {
  const user = await requireUser();
  const error = await run(() => updateAffiliate(user.id, fields(form)));
  if (error) return { error };
  revalidatePath(PAGE);
  return { ok: "Dados salvos." };
}

export async function changeCodeAction(form: FormData) {
  const user = await requireUser();
  const erro = await run(() => changeCode(user.id, str(form, "code")));
  redirect(withQuery(PAGE, erro ? { erro } : { ok: "Link alterado. O endereço antigo parou de funcionar." }));
}
