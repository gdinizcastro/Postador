import { PlanCard } from "@/components/PlanCard";
import { db } from "@/lib/db";
import { PLANS } from "@/lib/plans";
import { requireWorkspace } from "@/lib/session";
import { cancelPro, subscribePro } from "./actions";

export const metadata = { title: "Plano" };

export default async function PlanoPage({ searchParams }: PageProps<"/app/plano">) {
  const { workspace } = await requireWorkspace();
  const sub = await db.subscription.findUnique({ where: { workspaceId: workspace.id } });
  const returning = (await searchParams).retorno;
  const isPro = workspace.plan === "PRO";
  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-semibold">Seu plano</h1>
      {returning && !isPro && (
        <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm">Recebemos seu retorno do Mercado Pago. Assim que o pagamento for confirmado, o Pro é liberado automaticamente.</p>
      )}
      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <PlanCard plan={PLANS.FREE} highlight={!isPro} />
        <PlanCard plan={PLANS.PRO} highlight={isPro}>
          {isPro ? (
            <form action={cancelPro} className="mt-auto">
              <p className="mb-3 text-sm text-black/60">
                {sub?.currentPeriodEnd ? `Próxima cobrança em ${sub.currentPeriodEnd.toLocaleDateString("pt-BR")}.` : "Assinatura ativa."}
              </p>
              <button className="w-full rounded-full border border-black/15 py-2.5 text-sm">Cancelar assinatura</button>
            </form>
          ) : (
            <form action={subscribePro} className="mt-auto">
              <button className="w-full rounded-full bg-brand py-2.5 font-medium text-white hover:bg-brand-dark">Assinar com Mercado Pago</button>
            </form>
          )}
        </PlanCard>
      </div>
    </div>
  );
}
