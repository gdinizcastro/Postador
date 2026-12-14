// Assinaturas recorrentes via Mercado Pago (API de preapproval).
// Docs: https://www.mercadopago.com.br/developers/pt/docs/subscriptions
import crypto from "node:crypto";
import { BASE_URL, env } from "./env";
import { PLANS } from "./plans";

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
  init_point: string; // página de checkout do Mercado Pago
  next_payment_date?: string;
};

// Cria a assinatura Pro e devolve o link de checkout para o cliente.
// payerEmail precisa ser o e-mail da conta Mercado Pago de quem vai pagar: sem plano associado,
// o Mercado Pago recusa o pagamento se o e-mail não bater.
// startDate: para quem ainda tem dias pagos de uma assinatura cancelada, a 1ª cobrança fica para depois.
export function createProSubscription(workspaceId: string, payerEmail: string, startDate?: Date) {
  return mp<Preapproval>("/preapproval", {
    method: "POST",
    body: JSON.stringify({
      reason: "Postador.site Pro",
      external_reference: workspaceId,
      payer_email: payerEmail,
      back_url: `${BASE_URL}/app/plano?retorno=1`,
      status: "pending",
      auto_recurring: {
        frequency: 1,
        frequency_type: "months",
        transaction_amount: PLANS.PRO.priceBRL,
        currency_id: "BRL",
        ...(startDate ? { start_date: startDate.toISOString() } : {}),
      },
    }),
  });
}

export const getPreapproval = (id: string) => mp<Preapproval>(`/preapproval/${id}`);

export type AuthorizedPayment = { id: number | string; preapproval_id?: string; status?: string };
export const getAuthorizedPayment = (id: string) => mp<AuthorizedPayment>(`/authorized_payments/${id}`);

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
