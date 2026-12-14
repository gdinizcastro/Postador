import { handleWebhook } from "@/lib/billing";
import { verifyWebhookSignature } from "@/lib/mercadopago";

// Webhook de assinaturas. Configure no painel do Mercado Pago (Suas integrações → Webhooks):
// URL https://postador.site/api/webhooks/mercadopago, evento "Planos e assinaturas".
export async function POST(req: Request) {
  const url = new URL(req.url);
  const body = await req.json().catch(() => ({}));
  const type: string | undefined = body.type ?? url.searchParams.get("type") ?? undefined;
  // A assinatura (x-signature) é calculada sobre o data.id da URL; o corpo é só reserva.
  const raw = url.searchParams.get("data.id") ?? body.data?.id;
  const dataId = raw == null ? undefined : String(raw);
  if (!dataId) return new Response("ok");

  if (!verifyWebhookSignature(req.headers.get("x-signature"), req.headers.get("x-request-id"), dataId))
    return new Response("assinatura inválida", { status: 401 });

  try {
    await handleWebhook(type, dataId);
  } catch (e) {
    // Erro na API do Mercado Pago: devolve 500 para eles reenviarem o aviso mais tarde.
    console.error("[mercadopago] falha ao processar aviso", type, dataId, e);
    return new Response("erro", { status: 500 });
  }
  return new Response("ok");
}
