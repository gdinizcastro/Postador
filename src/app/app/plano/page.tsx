import { PlanCard } from "@/components/PlanCard";
import { overFreeLimits, refreshPendingSubscription } from "@/lib/billing";
import { db } from "@/lib/db";
import { PLANS } from "@/lib/plans";
import { requireWorkspace } from "@/lib/session";
import { cancelPro, subscribePro } from "./actions";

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
  const over = isPro ? await overFreeLimits(workspace.id, PLANS.FREE) : null;
  const owner = role === "OWNER";

  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-semibold">Seu plano</h1>
      {erro && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">{erro}</p>}
      {q.retorno && !active && (
        <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm">Recebemos seu retorno do Mercado Pago. Assim que o pagamento for confirmado, o Pro é liberado automaticamente (costuma levar poucos minutos). Atualize esta página para ver.</p>
      )}
      {q.retorno && active && (
        <p className="mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-800">Pagamento confirmado. Seu plano Pro está ativo!</p>
      )}
      {q.cancelado && (
        <p className="mt-4 rounded-lg bg-paper p-3 text-sm">Assinatura cancelada. Nenhuma nova cobrança será feita.</p>
      )}
      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <PlanCard plan={PLANS.FREE} highlight={!isPro} />
        <PlanCard plan={PLANS.PRO} highlight={isPro}>
          {active ? (
            <form action={cancelPro} className="mt-auto">
              <p className="mb-3 text-sm text-black/60">
                {sub?.currentPeriodEnd ? `Próxima cobrança em ${fmt(sub.currentPeriodEnd)}.` : "Assinatura ativa."}
              </p>
              {over && (over.companies > 0 || over.accounts > 0) && (
                <p className="mb-3 text-xs text-black/60">
                  Ao voltar para o Grátis, nada é apagado, mas você não poderá criar empresas, conectar contas novas ou agendar além do limite
                  enquanto estiver acima do limite ({PLANS.FREE.maxCompanies} empresas, {PLANS.FREE.maxSocialAccounts} contas, {PLANS.FREE.maxScheduledAtOnce} agendamentos ao mesmo tempo).
                </p>
              )}
              {owner && <button className="w-full rounded-full border border-black/15 py-2.5 text-sm">Cancelar assinatura</button>}
            </form>
          ) : owner ? (
            <form action={subscribePro} className="mt-auto space-y-3">
              {ending && (
                <p className="text-sm text-black/60">Seu Pro continua até {fmt(ending)}. Se assinar de novo, a primeira cobrança só acontece nessa data.</p>
              )}
              <label className="block text-sm">
                <span className="text-black/70">E-mail da sua conta Mercado Pago</span>
                <input
                  type="email" name="payerEmail" required defaultValue={user.email}
                  className="mt-1 w-full rounded-lg border border-black/15 px-3 py-2"
                />
                <span className="mt-1 block text-xs text-black/50">Precisa ser o mesmo e-mail com que você entra no Mercado Pago, senão o pagamento é recusado.</span>
              </label>
              <button className="w-full rounded-xl bg-brand font-semibold py-2.5 font-medium text-white hover:bg-brand-dark">Assinar com Mercado Pago</button>
            </form>
          ) : (
            <p className="mt-auto text-sm text-black/60">Só o dono da conta pode alterar o plano.</p>
          )}
        </PlanCard>
      </div>
    </div>
  );
}
