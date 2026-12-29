// Assinaturas recorrentes via Mercado Pago (API de preapproval).
// Docs: https://www.mercadopago.com.br/developers/pt/docs/subscriptions
import crypto from "node:crypto";
import { BASE_URL, env } from "./env";
import { CYCLE_LABEL, CYCLE_MONTHS, priceOf, TIERS } from "./plans";
import type { BillingCycle, PlanTier } from "@/generated/prisma/enums";

const API = "https://api.mercadopago.com";

export class MercadoPagoError extends Error {
  constructor(public status: number, message: string, public body: unknown) {
    super(message);
    this.name = "MercadoPagoError";
  }
}

async function mp<T>(path: string, init?: RequestInit): Promise<T> {
  if (!env.MERCADOPAGO_ACCESS_TOKEN) throw new Error("MERCADOPAGO_ACCESS_TOKEN não configurado");
  const r = await fetch(`${API}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${env.MERCADOPAGO_ACCESS_TOKEN}`, "Content-Type": "application/json", ...init?.headers },
  });
  const j = await r.json();
  if (!r.ok) throw new MercadoPagoError(r.status, j.message || `Mercado Pago HTTP ${r.status}`, j);
  return j as T;
}

export type Preapproval = {
  id: string;
  status: "pending" | "authorized" | "paused" | "cancelled";
  external_reference: string; // = workspaceId
  init_point?: string; // página de checkout do Mercado Pago (não usada no checkout transparente)
  next_payment_date?: string;
  auto_recurring?: { transaction_amount?: number; frequency?: number; frequency_type?: string };
  // Resumo das cobranças: charged_quantity = quantas cobranças já foram pagas.
  summarized?: { charged_quantity?: number | null };
};

// Plano escolhido na assinatura: Pro ou Pro + IA, mensal ou anual (anual = cobrança a cada 12 meses).
export type PlanChoice = { tier: PlanTier; cycle: BillingCycle };
export const subscriptionReason = (c: PlanChoice) => `Postador.site ${TIERS[c.tier].label} ${CYCLE_LABEL[c.cycle]}`;
// Valor e nome da cobrança, quando diferem do preço do plano (oferta com desconto, ver promo.ts).
export type Charge = { amount: number; reason: string };
const recurring = (c: PlanChoice, startDate?: Date, charge?: Charge) => ({
  frequency: CYCLE_MONTHS[c.cycle],
  frequency_type: "months",
  transaction_amount: charge?.amount ?? priceOf(c.tier, c.cycle),
  currency_id: "BRL",
  ...(startDate ? { start_date: startDate.toISOString() } : {}),
});

// Cria a assinatura já autorizada com o cartão digitado no site (checkout transparente).
// O cartão vira um token no navegador (formulário do Mercado Pago), então o número nunca passa
// pelo nosso servidor. Quem paga NÃO precisa ter conta no Mercado Pago: payerEmail é só o e-mail
// do comprador. A 1ª cobrança sai na hora (ou em startDate, para quem ainda tem dias pagos).
export function createProSubscription(workspaceId: string, payerEmail: string, cardToken: string, startDate: Date | undefined, choice: PlanChoice, charge?: Charge) {
  return mp<Preapproval>("/preapproval", {
    method: "POST",
    body: JSON.stringify({
      reason: charge?.reason ?? subscriptionReason(choice),
      external_reference: workspaceId,
      payer_email: payerEmail,
      card_token_id: cardToken,
      back_url: `${BASE_URL}/app/conta`,
      status: "authorized",
      auto_recurring: recurring(choice, startDate, charge),
    }),
  });
}

// Alternativa para quem prefere pagar com a conta Mercado Pago: cria a assinatura pendente e
// devolve o link (init_point) da página do Mercado Pago. Aqui payerEmail PRECISA ser o e-mail da
// conta Mercado Pago de quem paga (sem plano associado, o Mercado Pago recusa outro e-mail).
export function createProSubscriptionCheckout(workspaceId: string, payerEmail: string, startDate: Date | undefined, choice: PlanChoice, charge?: Charge) {
  return mp<Preapproval>("/preapproval", {
    method: "POST",
    body: JSON.stringify({
      reason: charge?.reason ?? subscriptionReason(choice),
      external_reference: workspaceId,
      payer_email: payerEmail,
      back_url: `${BASE_URL}/app/obrigado`,
      status: "pending",
      auto_recurring: recurring(choice, startDate, charge),
    }),
  });
}


// Troca o cartão de uma assinatura. Se ela estava pausada (ex.: cartão anterior recusado), reativa.
export const updatePreapprovalCard = (id: string, cardToken: string, reactivate = false) =>
  mp<Preapproval>(`/preapproval/${id}`, {
    method: "PUT",
    body: JSON.stringify({ card_token_id: cardToken, ...(reactivate ? { status: "authorized" } : {}) }),
  });

// Muda o valor das próximas cobranças (fim do desconto da oferta: volta ao preço cheio).
export const updatePreapprovalAmount = (id: string, amount: number) =>
  mp<Preapproval>(`/preapproval/${id}`, {
    method: "PUT",
    body: JSON.stringify({ auto_recurring: { transaction_amount: amount, currency_id: "BRL" } }),
  });

// Mensagem para o cliente quando o Mercado Pago recusa o cartão ao criar/alterar a assinatura.
// O Mercado Pago não padroniza bem esses erros, então só tratamos os casos claros.
export function cardErrorMessage(e: unknown): string {
  if (e instanceof MercadoPagoError && e.status >= 400 && e.status < 500) {
    const text = `${e.message} ${JSON.stringify(e.body)}`.toLowerCase();
    if (text.includes("card_token") || text.includes("token"))
      return "Os dados do cartão expiraram. Confira e tente de novo.";
    if (text.includes("payer_email") || text.includes("email"))
      return "O e-mail informado não foi aceito. Confira e tente de novo.";
    return "O cartão foi recusado. Confira os dados ou use outro cartão de crédito.";
  }
  return "Não foi possível falar com o Mercado Pago agora. Nenhuma cobrança foi feita. Tente de novo em alguns minutos.";
}

export const getPreapproval = (id: string) => mp<Preapproval>(`/preapproval/${id}`);

// Cobrança de uma assinatura. payment.status = "approved" quando o cartão foi cobrado.
export type AuthorizedPayment = { id: number | string; preapproval_id?: string; status?: string; transaction_amount?: number | string; payment?: { id?: number | string; status?: string } };
export const getAuthorizedPayment = (id: string) => mp<AuthorizedPayment>(`/authorized_payments/${id}`);

export const searchAuthorizedPayments = (preapprovalId: string) =>
  mp<{ results: AuthorizedPayment[] }>(`/authorized_payments/search?preapproval_id=${encodeURIComponent(preapprovalId)}`);

// Recarga mensal de créditos do X: assinatura à parte da do plano, no cartão digitado no site.
export function createXRecharge(externalReference: string, payerEmail: string, cardToken: string, amount: number, credits: number) {
  return mp<Preapproval>("/preapproval", {
    method: "POST",
    body: JSON.stringify({
      reason: `Postador.site ${credits.toLocaleString("pt-BR")} créditos do X por mês`,
      external_reference: externalReference,
      payer_email: payerEmail,
      card_token_id: cardToken,
      back_url: `${BASE_URL}/app/plano/creditos-x`,
      status: "authorized",
      auto_recurring: { frequency: 1, frequency_type: "months", transaction_amount: amount, currency_id: "BRL" },
    }),
  });
}

export const cancelPreapproval = (id: string) =>
  mp<Preapproval>(`/preapproval/${id}`, { method: "PUT", body: JSON.stringify({ status: "cancelled" }) });

// Valida o cabeçalho x-signature dos webhooks ("ts=...,v1=...").
export function verifyWebhookSignature(signature: string | null, requestId: string | null, dataId: string) {
  if (!env.MERCADOPAGO_WEBHOOK_SECRET) return env.NODE_ENV !== "production";
  if (!signature) return false;
  const parts = Object.fromEntries(signature.split(",").map((p) => p.trim().split("=") as [string, string]));
  const manifest = `id:${dataId.toLowerCase()};request-id:${requestId ?? ""};ts:${parts.ts};`;
  const expected = crypto.createHmac("sha256", env.MERCADOPAGO_WEBHOOK_SECRET).update(manifest).digest("hex");
  return !!parts.v1 && parts.v1.length === expected.length &&
    crypto.timingSafeEqual(Buffer.from(parts.v1), Buffer.from(expected));
}

// ---------- Pix (pagamento avulso) ----------
// Docs: https://www.mercadopago.com.br/developers/pt/docs/checkout-api/integration-configuration/integrate-pix

export type MpPayment = {
  id: number | string;
  status: "pending" | "approved" | "authorized" | "in_process" | "in_mediation" | "rejected" | "cancelled" | "refunded" | "charged_back";
  external_reference?: string;
  date_of_expiration?: string;
  point_of_interaction?: { transaction_data?: { qr_code?: string; qr_code_base64?: string; ticket_url?: string } };
};

// Data no formato que o Mercado Pago aceita (com o fuso de Brasília): 2026-12-18T15:30:00.000-03:00
export const mpDate = (d: Date) => `${new Date(d.getTime() - 3 * 3600_000).toISOString().slice(0, 23)}-03:00`;

// Cria a cobrança Pix (QR Code + copia e cola). externalReference identifica a cobrança no aviso.
export function createPixPayment(p: {
  amount: number; description: string; email: string; firstName?: string; externalReference: string; expiresAt: Date; idempotencyKey: string;
}) {
  return mp<MpPayment>("/v1/payments", {
    method: "POST",
    headers: { "X-Idempotency-Key": p.idempotencyKey },
    body: JSON.stringify({
      transaction_amount: p.amount,
      description: p.description,
      payment_method_id: "pix",
      external_reference: p.externalReference,
      date_of_expiration: mpDate(p.expiresAt),
      notification_url: `${BASE_URL}/api/webhooks/mercadopago?source_news=webhooks`,
      payer: { email: p.email, ...(p.firstName ? { first_name: p.firstName } : {}) },
    }),
  });
}

export const getPayment = (id: string) => mp<MpPayment>(`/v1/payments/${id}`);
