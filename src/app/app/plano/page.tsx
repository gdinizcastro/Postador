import Link from "next/link";
import { PlanCard } from "@/components/PlanCard";
import { daysLeft, refreshPendingSubscription } from "@/lib/billing";
import { db } from "@/lib/db";
import { PLANS } from "@/lib/plans";
import { requireWorkspace } from "@/lib/session";

export const metadata = { title: "Plano" };

const fmt = (d: Date) => d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });

export default async function PlanoPage({ searchParams }: PageProps<"/app/plano">) {
  const ctx = await requireWorkspace();
  const { role } = ctx;
  // Se o aviso do Mercado Pago ainda não chegou, confere direto na API ao abrir esta tela.
  const refreshed = await refreshPendingSubscription(ctx.workspace.id);
  const workspace = refreshed ? { ...ctx.workspace, plan: refreshed } : ctx.workspace;
  const sub = await db.subscription.findUnique({ where: { workspaceId: workspace.id } });
  const q = await searchParams;
  const erro = typeof q.erro === "string" ? q.erro : null;
  const isPro = workspace.plan === "PRO";
  const inTrial = workspace.plan === "TRIAL";
  const active = sub?.status === "AUTHORIZED";
  // Cancelou (ou o pagamento falhou), mas ainda está dentro do período pago.
  const ending = isPro && !active && sub?.currentPeriodEnd ? sub.currentPeriodEnd : null;
  const owner = role === "OWNER";
  const left = daysLeft(workspace.trialEndsAt);
  const pixUntil = isPro && !active && workspace.pixPaidUntil && workspace.pixPaidUntil > new Date() ? workspace.pixPaidUntil : null;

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
      {inTrial && !active && (
        <div className="mt-4 rounded-2xl bg-brand-soft p-4 text-sm">
          <p className="font-bold">Você está no teste grátis do {PLANS.PRO.label}: {left === 1 ? "falta 1 dia" : `faltam ${left} dias`}{workspace.trialEndsAt ? ` (até ${fmt(workspace.trialEndsAt)})` : ""}.</p>
          <p className="mt-1 text-black/65">Nada é cobrado sem você assinar. Se assinar agora, os dias de teste continuam grátis e a primeira cobrança só acontece quando o teste acabar.</p>
        </div>
      )}
      {workspace.plan === "INACTIVE" && (
        <div className="mt-4 rounded-2xl bg-red-50 p-4 text-sm">
          <p className="font-bold text-red-800">Sua conta está sem plano.</p>
          <p className="mt-1 text-black/65">Nada foi apagado: empresas, contas e publicações continuam guardadas. Assine para voltar a criar e publicar. As publicações retidas podem ser enviadas de novo em Publicações, com Tentar de novo.</p>
        </div>
      )}
      <div className="mt-6 max-w-md">
        <PlanCard plan={PLANS.PRO} highlight>
          {active ? (
            <div className="mt-auto">
              <p className="mb-3 text-sm text-black/60">
                {sub?.currentPeriodEnd ? `Próxima cobrança em ${fmt(sub.currentPeriodEnd)}.` : "Assinatura ativa."}
              </p>
              <Link href="/app/conta" className="block w-full rounded-full border border-black/15 py-2.5 text-center text-sm">Gerenciar assinatura</Link>
            </div>
          ) : pixUntil ? (
            <div className="mt-auto space-y-3">
              <p className="text-sm text-black/60">Pago por Pix até {fmt(pixUntil)}. Avisamos por e-mail 3 dias antes de vencer.</p>
              {owner && <Link href="/app/checkout?metodo=pix" className="cta block w-full rounded-xl bg-brand py-3 text-center font-bold text-white hover:bg-brand-dark">Renovar com Pix</Link>}
            </div>
          ) : owner ? (
            <div className="mt-auto space-y-3">
              {ending && (
                <p className="text-sm text-black/60">Seu Pro continua até {fmt(ending)}. Se assinar de novo, a primeira cobrança só acontece nessa data.</p>
              )}
              <Link href="/app/checkout" className="cta block w-full rounded-xl bg-brand py-3 text-center font-bold text-white hover:bg-brand-dark">Quero esse</Link>
              <p className="text-center text-xs text-black/50">Cartão de crédito (renova sozinho) ou Pix (1 mês por vez).</p>
            </div>
          ) : (
            <p className="mt-auto text-sm text-black/60">Só o dono da conta pode alterar o plano.</p>
          )}
        </PlanCard>
      </div>
    </div>
  );
}
