// Regras de cobrança: liga o estado da assinatura no Mercado Pago ao plano do workspace.
import { db } from "./db";
import { onPlanChanged, onSubscriptionCancelled } from "./notify";
import { getAuthorizedPayment, getPreapproval, type Preapproval } from "./mercadopago";
import type { Plan, SubscriptionStatus } from "@/generated/prisma/enums";

export const STATUS: Record<Preapproval["status"], SubscriptionStatus> = {
  pending: "PENDING", authorized: "AUTHORIZED", paused: "PAUSED", cancelled: "CANCELLED",
};

// Pro enquanto a assinatura está autorizada. Cancelada (ou pausada, ou trocando de cartão):
// continua Pro até o fim do período já pago (currentPeriodEnd), depois volta para Grátis.
export function planFor(status: SubscriptionStatus, paidUntil: Date | null, now = new Date()): Plan {
  if (status === "AUTHORIZED") return "PRO";
  return paidUntil && paidUntil > now ? "PRO" : "FREE";
}

// Data da 1ª cobrança ao assinar: só adia para o fim do período pago se o workspace AINDA é Pro
// (cancelou mas tem dias pagos). Se já voltou ao Grátis (ex.: assinatura de teste apagada à mão),
// cobra na hora: senão o Mercado Pago mostra os dias restantes como "dias grátis".
export function deferredStartDate(plan: Plan, paidUntil: Date | null | undefined, now = new Date()) {
  return plan === "PRO" && paidUntil && paidUntil > now ? paidUntil : undefined;
}

// Aplica no banco o estado real de uma assinatura buscada na API do Mercado Pago.
// Devolve o plano resultante, ou null se o aviso era de uma assinatura antiga e foi ignorado.
export async function applyPreapproval(pre: Preapproval, now = new Date()): Promise<Plan | null> {
  const workspaceId = pre.external_reference;
  if (!workspaceId) return null;
  const ws = await db.workspace.findUnique({ where: { id: workspaceId }, include: { subscription: true } });
  if (!ws) return null;

  const status = STATUS[pre.status] ?? "PENDING";
  const current = ws.subscription;
  // Aviso de uma assinatura antiga (ex.: link de checkout abandonado que foi substituído).
  // Só a adotamos se ela foi paga; senão, ignoramos para não estragar a assinatura atual.
  if (current && current.externalId !== pre.id && status !== "AUTHORIZED") return null;

  // O fim do período pago só é atualizado enquanto a assinatura está ativa: depois de
  // cancelada, o Mercado Pago ainda pode mostrar uma "próxima cobrança" que não vai acontecer.
  const nextPayment = pre.next_payment_date ? new Date(pre.next_payment_date) : null;
  const paidUntil = status === "AUTHORIZED" ? (nextPayment ?? current?.currentPeriodEnd ?? null) : (current?.currentPeriodEnd ?? null);
  const plan = planFor(status, paidUntil, now);

  await db.$transaction([
    db.subscription.upsert({
      where: { workspaceId },
      create: { workspaceId, externalId: pre.id, status, currentPeriodEnd: paidUntil },
      update: { externalId: pre.id, status, currentPeriodEnd: paidUntil },
    }),
    db.workspace.update({ where: { id: workspaceId }, data: { plan } }),
  ]);
  await onPlanChanged(workspaceId, ws.plan, plan);
  // Cancelou agora, mas continua Pro até o fim do período pago: avisa a data.
  if (status === "CANCELLED" && current?.status !== "CANCELLED" && current?.externalId === pre.id && plan === "PRO")
    await onSubscriptionCancelled(workspaceId, paidUntil);
  return plan;
}

// Webhook "Planos e assinaturas". Nunca confia no corpo do aviso: busca o estado real na API.
export async function handleWebhook(type: string | null | undefined, dataId: string) {
  if (type === "subscription_preapproval") return applyPreapproval(await getPreapproval(dataId));
  if (type === "subscription_authorized_payment") {
    // Cobrança mensal criada/paga/recusada: atualiza a assinatura (próxima cobrança e estado).
    const payment = await getAuthorizedPayment(dataId);
    if (payment.preapproval_id) return applyPreapproval(await getPreapproval(payment.preapproval_id));
  }
  return null;
}

// Reserva para quando o webhook atrasa ou falha: se há um checkout pendente, pergunta à API.
// Devolve o plano atualizado, ou null se não havia nada pendente (ou a API falhou).
export async function refreshPendingSubscription(workspaceId: string) {
  const sub = await db.subscription.findUnique({ where: { workspaceId } });
  if (sub?.status !== "PENDING") return null;
  try {
    return await applyPreapproval(await getPreapproval(sub.externalId));
  } catch (e) {
    console.error("[mercadopago] falha ao conferir assinatura pendente", e);
    return null;
  }
}

// Reserva geral do webhook: confere na API todas as assinaturas em andamento (pendentes ou
// ativas). Pega renovações, falhas de pagamento e cancelamentos feitos pelo lado do Mercado Pago
// mesmo se o aviso não chegar. O worker roda junto com a expiração, de hora em hora.
export async function resyncSubscriptions() {
  const subs = await db.subscription.findMany({
    where: { status: { in: ["PENDING", "AUTHORIZED"] } },
    select: { externalId: true },
  });
  let changed = 0;
  for (const s of subs) {
    try {
      await applyPreapproval(await getPreapproval(s.externalId));
      changed++;
    } catch (e) {
      console.error("[mercadopago] falha ao conferir assinatura", s.externalId, e);
    }
  }
  return changed;
}

// Rebaixa para Grátis quem cancelou e já passou do período pago. O worker roda isso de hora em hora.
export async function expireEndedSubscriptions(now = new Date()) {
  const ended = await db.subscription.findMany({
    where: { status: { not: "AUTHORIZED" }, currentPeriodEnd: { lte: now }, workspace: { plan: "PRO" } },
    select: { workspaceId: true },
  });
  if (!ended.length) return 0;
  const r = await db.workspace.updateMany({ where: { id: { in: ended.map((s) => s.workspaceId) } }, data: { plan: "FREE" } });
  for (const s of ended) await onPlanChanged(s.workspaceId, "PRO", "FREE");
  return r.count;
}

// O que o workspace tem a mais do que o plano Grátis permite (para avisar antes/depois de rebaixar).
// Nada é apagado: só fica bloqueado criar empresas/contas novas até voltar ao limite.
export async function overFreeLimits(workspaceId: string, limits: { maxCompanies: number; maxSocialAccounts: number }) {
  const [companies, accounts] = await Promise.all([
    db.company.count({ where: { workspaceId } }),
    db.socialAccount.count({ where: { company: { workspaceId } } }),
  ]);
  return {
    companies: Math.max(0, companies - limits.maxCompanies),
    accounts: Math.max(0, accounts - limits.maxSocialAccounts),
  };
}
