import { db } from "@/lib/db";
import { getPreapproval, verifyWebhookSignature } from "@/lib/mercadopago";
import type { SubscriptionStatus } from "@/generated/prisma/enums";

// Webhook de assinaturas. Configure no painel do Mercado Pago:
// URL https://postador.site/api/webhooks/mercadopago, evento "Planos e assinaturas".
const STATUS: Record<string, SubscriptionStatus> = {
  pending: "PENDING", authorized: "AUTHORIZED", paused: "PAUSED", cancelled: "CANCELLED",
};

export async function POST(req: Request) {
  const url = new URL(req.url);
  const body = await req.json().catch(() => ({}));
  const type = body.type ?? url.searchParams.get("type");
  const dataId: string | undefined = body.data?.id ?? url.searchParams.get("data.id") ?? undefined;
  if (!dataId) return new Response("ok");

  if (!verifyWebhookSignature(req.headers.get("x-signature"), req.headers.get("x-request-id"), dataId))
    return new Response("assinatura inválida", { status: 401 });

  if (type === "subscription_preapproval") {
    // Nunca confiar no corpo do webhook: buscar o estado real na API.
    const pre = await getPreapproval(dataId);
    const workspaceId = pre.external_reference;
    const status = STATUS[pre.status] ?? "PENDING";
    await db.$transaction([
      db.subscription.upsert({
        where: { workspaceId },
        create: { workspaceId, externalId: pre.id, status,
          currentPeriodEnd: pre.next_payment_date ? new Date(pre.next_payment_date) : null },
        update: { externalId: pre.id, status,
          currentPeriodEnd: pre.next_payment_date ? new Date(pre.next_payment_date) : null },
      }),
      db.workspace.update({ where: { id: workspaceId }, data: { plan: status === "AUTHORIZED" ? "PRO" : "FREE" } }),
    ]);
  }
  // Pagamentos individuais da assinatura (subscription_authorized_payment) podem ser tratados aqui depois.
  return new Response("ok");
}
