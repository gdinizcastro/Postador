"use server";

import { redirect } from "next/navigation";
import { withQuery } from "@/lib/action-result";
import { applyPreapproval, BillingError, changeCard, subscribeWithCard, type CardInfo } from "@/lib/billing";
import { db } from "@/lib/db";
import { cancelPreapproval, cardErrorMessage, MercadoPagoError } from "@/lib/mercadopago";
import { requireWorkspace } from "@/lib/session";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const fail = (erro: string, path = "/app/plano"): never => redirect(withQuery(path, { erro }));

// Dados que o formulário de cartão do Mercado Pago entrega no navegador (o número do cartão não vem).
export type CardSubmit = { token: string; email?: string; brand?: string; lastFour?: string };
export type CardResult = { ok: true } | { ok: false; error: string };

const card = (d: CardSubmit): CardInfo => ({ brand: d.brand, lastFour: d.lastFour });

async function runCard(what: string, fn: () => Promise<unknown>): Promise<CardResult> {
  try {
    await fn();
    return { ok: true };
  } catch (e) {
    if (e instanceof BillingError) return { ok: false, error: e.message };
    console.error(`[mercadopago] falha ao ${what}`, e, e instanceof MercadoPagoError ? JSON.stringify(e.body) : "");
    return { ok: false, error: cardErrorMessage(e) };
  }
}

// Checkout transparente: assina o Pro com o cartão digitado no site (sem conta Mercado Pago).
export async function subscribeProWithCard(d: CardSubmit): Promise<CardResult> {
  const { user, workspace, role } = await requireWorkspace();
  if (role !== "OWNER") return { ok: false, error: "Só o dono da conta pode assinar." };
  const email = String(d.email || user.email).trim().toLowerCase();
  if (!EMAIL.test(email)) return { ok: false, error: "Informe um e-mail válido." };
  if (!d.token) return { ok: false, error: "Preencha os dados do cartão." };
  return runCard("criar assinatura", () => subscribeWithCard(workspace.id, email, d.token, card(d)));
}

export async function changeCardAction(d: CardSubmit): Promise<CardResult> {
  const { workspace, role } = await requireWorkspace();
  if (role !== "OWNER") return { ok: false, error: "Só o dono da conta pode trocar o cartão." };
  if (!d.token) return { ok: false, error: "Preencha os dados do cartão." };
  return runCard("trocar cartão", () => changeCard(workspace.id, d.token, card(d)));
}

export async function cancelPro() {
  const { workspace, role } = await requireWorkspace();
  if (role !== "OWNER") fail("Só o dono da conta pode cancelar.", "/app/conta");
  const sub = await db.subscription.findUnique({ where: { workspaceId: workspace.id } });
  if (!sub || sub.status === "CANCELLED") redirect("/app/conta");
  try {
    // Aplica na hora (sem esperar o webhook). O Pro continua até o fim do período já pago.
    await applyPreapproval(await cancelPreapproval(sub.externalId));
  } catch (e) {
    console.error("[mercadopago] falha ao cancelar assinatura", e);
    return fail("Não foi possível cancelar agora. Tente de novo em alguns minutos.", "/app/conta");
  }
  redirect(withQuery("/app/conta", { ok: "Assinatura cancelada. Nenhuma nova cobrança será feita." }));
}
