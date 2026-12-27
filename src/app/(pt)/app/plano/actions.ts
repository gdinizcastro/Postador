"use server";

import { redirect } from "next/navigation";
import { withQuery } from "@/lib/action-result";
import { applyPreapproval, BillingError, changeCard, startAgencyTrial, startAiTrial, subscribeWithCard, subscribeWithMpAccount, type CardInfo, type PlanChoice } from "@/lib/billing";
import { db } from "@/lib/db";
import { cancelPreapproval, cardErrorMessage, MercadoPagoError } from "@/lib/mercadopago";
import { createPixCharge } from "@/lib/pix";
import { cycleSlug, parseCycle, parseTier, tierSlug } from "@/lib/plans";
import { requireWorkspace } from "@/lib/session";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const fail = (erro: string, path = "/app/plano"): never => redirect(withQuery(path, { erro }));

// Dados que o formulário de cartão do Mercado Pago entrega no navegador (o número do cartão não vem).
export type CardSubmit = { token: string; email?: string; brand?: string; lastFour?: string; plano?: string; ciclo?: string; pacotes?: number };
export type CardResult = { ok: true } | { ok: false; error: string };

const card = (d: CardSubmit): CardInfo => ({ brand: d.brand, lastFour: d.lastFour });
// Plano escolhido no checkout (?plano=pro|pro-ia|agencia&ciclo=mensal|anual).
const choiceOf = (plano: unknown, ciclo: unknown): PlanChoice => ({ tier: parseTier(plano), cycle: parseCycle(ciclo) });
const checkoutPath = (c: PlanChoice, pix = false) =>
  `/app/checkout?plano=${tierSlug(c.tier)}&ciclo=${cycleSlug(c.cycle)}${pix ? "&metodo=pix" : ""}`;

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
  return runCard("criar assinatura", () => subscribeWithCard(workspace.id, email, d.token, card(d), choiceOf(d.plano, d.ciclo)));
}

// Alternativa: pagar com a conta Mercado Pago (vai para a página do Mercado Pago).
export async function subscribeProWithMpAccount(form: FormData) {
  const { workspace, role } = await requireWorkspace();
  const choice = choiceOf(form.get("plano"), form.get("ciclo"));
  const back = checkoutPath(choice);
  if (role !== "OWNER") fail("Só o dono da conta pode assinar.", back);
  const payerEmail = String(form.get("payerEmail") ?? "").trim().toLowerCase();
  if (!EMAIL.test(payerEmail)) fail("Informe o e-mail da sua conta Mercado Pago.", back);
  let url: string;
  try {
    url = await subscribeWithMpAccount(workspace.id, payerEmail, choice);
  } catch (e) {
    if (e instanceof BillingError) return fail(e.message, back);
    console.error("[mercadopago] falha ao criar assinatura (conta MP)", e, e instanceof MercadoPagoError ? JSON.stringify(e.body) : "");
    // 400 "User bad request": o e-mail não é de uma conta Mercado Pago (ou é o da conta que recebe).
    if (e instanceof MercadoPagoError && e.status === 400)
      return fail(`O Mercado Pago não encontrou uma conta com o e-mail ${payerEmail}. Confira o e-mail ou pague com cartão.`, back);
    return fail("Não foi possível abrir o Mercado Pago agora. Tente de novo em alguns minutos.", back);
  }
  redirect(url);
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

// Pix: gera a cobrança do plano escolhido (1 mês ou 12 meses) e abre a tela do QR Code.
export async function payWithPix(form: FormData) {
  const { user, workspace, role } = await requireWorkspace();
  const choice = choiceOf(form.get("plano"), form.get("ciclo"));
  const back = checkoutPath(choice, true);
  if (role !== "OWNER") fail("Só o dono da conta pode pagar o plano.", back);
  let pixId: string;
  try {
    pixId = (await createPixCharge(workspace.id, { email: user.email, name: user.name }, new Date(), choice)).id;
  } catch (e) {
    if (e instanceof BillingError) return fail(e.message, back);
    console.error("[pix] falha ao gerar cobrança", e, e instanceof MercadoPagoError ? JSON.stringify(e.body) : "");
    return fail("Não foi possível gerar o Pix agora. Nada foi cobrado. Tente de novo em alguns minutos.", back);
  }
  redirect(`/app/checkout/pix/${pixId}`);
}

// Liga o teste grátis de 7 dias do Pro + IA (uma vez por conta, durante o teste grátis).
export async function startAiTrialAction() {
  const { workspace, role } = await requireWorkspace();
  if (role !== "OWNER") fail("Só o dono da conta pode mudar o plano.");
  try {
    await startAiTrial(workspace.id);
  } catch (e) {
    if (e instanceof BillingError) return fail(e.message);
    throw e;
  }
  redirect(withQuery("/app/ia", { ok: "Teste do Pro + IA ativado. Aproveite o estúdio de IA!" }));
}

// Liga o teste grátis de 3 dias do Agência (uma vez por conta, durante o teste grátis).
export async function startAgencyTrialAction() {
  const { workspace, role } = await requireWorkspace();
  if (role !== "OWNER") fail("Só o dono da conta pode mudar o plano.");
  try {
    await startAgencyTrial(workspace.id);
  } catch (e) {
    if (e instanceof BillingError) return fail(e.message);
    throw e;
  }
  redirect(withQuery("/app/plano", { ok: "Teste do Agência ativado. Convide sua equipe e aproveite!" }));
}
