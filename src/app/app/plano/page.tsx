import Link from "next/link";
import { CardForm } from "@/components/billing/CardForm";
import { PlanCard } from "@/components/PlanCard";
import { refreshPendingSubscription } from "@/lib/billing";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { PLANS, formatBRL } from "@/lib/plans";
import { requireWorkspace } from "@/lib/session";
import { subscribeProWithCard } from "./actions";

export const metadata = { title: "Plano" };

const fmt = (d: Date) => d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });

export default async function PlanoPage({ searchParams }: PageProps<"/app/plano">) {
  const ctx = await requireWorkspace();
  const { user, role } = ctx;
  // Se o aviso do Mercado Pago ainda não chegou, confere direto na API ao abrir esta tela.
  const refreshed = await refreshPendingSubscription(ctx.workspace.id);
  const workspace = refreshed ? { ...ctx.workspace, plan: refreshed } : ctx.workspace;
  const sub = await db.subscription.findUnique({ where: { workspaceId: workspace.id } });
  const q = await searchParams;
  const erro = typeof q.erro === "string" ? q.erro : null;
  const isPro = workspace.plan === "PRO";
  const active = sub?.status === "AUTHORIZED";
  // Cancelou (ou o pagamento falhou), mas ainda está dentro do período pago.
  const ending = isPro && !active && sub?.currentPeriodEnd ? sub.currentPeriodEnd : null;
  const owner = role === "OWNER";

  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-black tracking-tight">Seu plano</h1>
      {erro && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">{erro}</p>}
      {q.retorno && !active && (
        <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm">Recebemos seu retorno do Mercado Pago. Assim que o pagamento for confirmado, o Pro é liberado automaticamente (costuma levar poucos minutos). Atualize esta página para ver.</p>
      )}
      {q.retorno && active && (
        <p className="mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-800">Pagamento confirmado. Seu plano Pro está ativo!</p>
      )}
      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <PlanCard plan={PLANS.FREE} highlight={!isPro} />
        <PlanCard plan={PLANS.PRO} highlight={isPro}>
          {active ? (
            <div className="mt-auto">
              <p className="mb-3 text-sm text-black/60">
                {sub?.currentPeriodEnd ? `Próxima cobrança em ${fmt(sub.currentPeriodEnd)}.` : "Assinatura ativa."}
              </p>
              <Link href="/app/conta" className="block w-full rounded-full border border-black/15 py-2.5 text-center text-sm">Gerenciar assinatura</Link>
            </div>
          ) : owner ? (
            <div className="mt-auto space-y-3">
              {ending && (
                <p className="text-sm text-black/60">Seu Pro continua até {fmt(ending)}. Se assinar de novo, a primeira cobrança só acontece nessa data.</p>
              )}
              {env.MERCADOPAGO_PUBLIC_KEY ? (
                <>
                  <p className="text-sm text-black/60">Pague com cartão de crédito aqui mesmo. Não precisa ter conta no Mercado Pago.</p>
                  <CardForm
                    publicKey={env.MERCADOPAGO_PUBLIC_KEY}
                    amount={PLANS.PRO.priceBRL}
                    email={user.email}
                    submitLabel="Assinar o Pro"
                    action={subscribeProWithCard}
                    successUrl="/app/conta?ok=Pagamento+aprovado.+Seu+plano+Pro+est%C3%A1+ativo!"
                  />
                  <p className="text-xs text-black/50">Cobrança mensal de {formatBRL(PLANS.PRO.priceBRL)} processada pelo Mercado Pago. Cancele quando quiser em Meus dados.</p>
                </>
              ) : (
                <p className="text-sm text-black/60">Pagamento indisponível no momento. Tente de novo mais tarde.</p>
              )}
            </div>
          ) : (
            <p className="mt-auto text-sm text-black/60">Só o dono da conta pode alterar o plano.</p>
          )}
        </PlanCard>
      </div>
    </div>
  );
}
