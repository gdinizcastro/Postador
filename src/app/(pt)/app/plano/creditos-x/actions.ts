"use server";

import { redirect } from "next/navigation";
import { withQuery } from "@/lib/action-result";
import { BillingError } from "@/lib/billing";
import { X_ENABLED } from "@/lib/features";
import { cardErrorMessage, MercadoPagoError } from "@/lib/mercadopago";
import { createXCreditsPix } from "@/lib/pix";
import { requireWorkspace } from "@/lib/session";
import { can, permissionMessage } from "@/lib/team-shared";
import { cancelXRecharge, parsePacks, startXRecharge } from "@/lib/x-credits";
import type { CardResult, CardSubmit } from "../actions";

const PATH = "/app/plano/creditos-x";
const fail = (erro: string): never => redirect(withQuery(PATH, { erro }));
const logMp = (what: string, e: unknown) => console.error(`[x-creditos] falha ao ${what}`, e, e instanceof MercadoPagoError ? JSON.stringify(e.body) : "");

async function billingCtx() {
  const ctx = await requireWorkspace();
  const error = !X_ENABLED ? "O X não está disponível no momento." : can(ctx.role, "billing") ? null : permissionMessage("billing");
  return { ...ctx, error };
}

// Pacote avulso: gera o Pix e abre a tela do QR Code.
export async function buyXCreditsPix(form: FormData) {
  const { user, workspace, error } = await billingCtx();
  if (error) return fail(error);
  let id: string;
  try {
    id = (await createXCreditsPix(workspace.id, { email: user.email, name: user.name }, parsePacks(form.get("pacotes")))).id;
  } catch (e) {
    if (e instanceof BillingError) return fail(e.message);
    logMp("gerar Pix", e);
    return fail("Não foi possível gerar o Pix agora. Nada foi cobrado. Tente de novo em alguns minutos.");
  }
  redirect(`/app/checkout/pix/${id}`);
}

// Recarga mensal no cartão digitado no site.
export async function startXRechargeAction(d: CardSubmit): Promise<CardResult> {
  const { user, workspace, error } = await billingCtx();
  if (error) return { ok: false, error };
  if (!d.token) return { ok: false, error: "Preencha os dados do cartão." };
  try {
    await startXRecharge(workspace.id, String(d.email || user.email).trim().toLowerCase(), d.token, parsePacks(d.pacotes), { brand: d.brand, lastFour: d.lastFour });
    return { ok: true };
  } catch (e) {
    if (e instanceof BillingError) return { ok: false, error: e.message };
    logMp("ativar a recarga", e);
    return { ok: false, error: cardErrorMessage(e) };
  }
}

export async function cancelXRechargeAction() {
  // Não olha X_ENABLED: mesmo com o X desligado no site, ninguém fica preso a uma cobrança.
  const { workspace, role } = await requireWorkspace();
  if (!can(role, "billing")) return fail(permissionMessage("billing"));
  try {
    await cancelXRecharge(workspace.id);
  } catch (e) {
    if (e instanceof BillingError) return fail(e.message);
    logMp("cancelar a recarga", e);
    return fail("Não foi possível cancelar agora. Tente de novo em alguns minutos.");
  }
  redirect(withQuery(PATH, { ok: "Recarga mensal cancelada. Seus créditos continuam na conta." }));
}
