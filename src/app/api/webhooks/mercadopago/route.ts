import { handleWebhook } from "@/lib/billing";
import { getAuthorizedPayment, getPayment, getPreapproval, verifyWebhookSignature } from "@/lib/mercadopago";
import { applyPixPayment } from "@/lib/pix";
import { applyXRecharge, creditXRecharge, isXRecharge } from "@/lib/x-credits";

// Recarga mensal de créditos do X: assinatura separada da do plano, avisada pelos mesmos eventos.
// Devolve false quando o aviso é da assinatura do plano.
async function handleXRecharge(type: string | undefined, dataId: string) {
  const payment = type === "subscription_authorized_payment" ? await getAuthorizedPayment(dataId) : null;
  const preapprovalId = payment ? payment.preapproval_id : type === "subscription_preapproval" ? dataId : null;
  if (!preapprovalId) return false;
  const pre = await getPreapproval(preapprovalId);
  if (!isXRecharge(pre)) return false;
  await applyXRecharge(pre);
  if (payment) await creditXRecharge(payment);
  return true;
}

// Webhook de assinaturas. Configure no painel do Mercado Pago (Suas integrações → Webhooks):
// URL https://postador.site/api/webhooks/mercadopago, evento "Planos e assinaturas".
// Os pagamentos por Pix avisam nesta mesma URL (notification_url de cada cobrança, tipo "payment").
export async function POST(req: Request) {
  const url = new URL(req.url);
  const body = await req.json().catch(() => ({}));
  const type: string | undefined = body.type ?? url.searchParams.get("type") ?? undefined;
  // A assinatura (x-signature) é calculada sobre o data.id da URL; o corpo é só reserva.
  const raw = url.searchParams.get("data.id") ?? body.data?.id;
  const dataId = raw == null ? undefined : String(raw);
  if (!dataId) return new Response("ok");

  if (!verifyWebhookSignature(req.headers.get("x-signature"), req.headers.get("x-request-id"), dataId)) {
    // Diagnóstico (sem segredos): o que veio para montar a assinatura.
    console.warn("[mercadopago] webhook com assinatura inválida", JSON.stringify({
      type, dataId, query: url.search, requestId: req.headers.get("x-request-id"),
      ts: req.headers.get("x-signature")?.match(/ts=([^,]+)/)?.[1] ?? null,
      hasSignature: !!req.headers.get("x-signature"),
    }));
    return new Response("assinatura inválida", { status: 401 });
  }

  try {
    if (type === "payment") await applyPixPayment(await getPayment(dataId));
    else if (!(await handleXRecharge(type, dataId))) await handleWebhook(type, dataId);
  } catch (e) {
    // Erro na API do Mercado Pago: devolve 500 para eles reenviarem o aviso mais tarde.
    console.error("[mercadopago] falha ao processar aviso", type, dataId, e);
    return new Response("erro", { status: 500 });
  }
  return new Response("ok");
}
