import { daysLeft } from "@/lib/billing";
import { limitsOf } from "@/lib/plans";
import { requireWorkspace } from "@/lib/session";

export const metadata = { title: "Seu plano" };

const fmt = (d: Date) => d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });

// No app de celular, as páginas de compra (plano, checkout, oferta) mostram só o plano atual:
// pela regra de pagamentos da Play Store, o app não vende nem indica onde comprar.
export default async function PlanoNoAppPage() {
  const { workspace } = await requireWorkspace();
  const plan = limitsOf(workspace);
  const trialLeft = workspace.plan === "TRIAL" ? daysLeft(workspace.trialEndsAt) : null;
  return (
    <div className="max-w-xl">
      <h1 className="text-2xl font-semibold">Seu plano</h1>
      <div className="mt-6 rounded-3xl border border-black/10 bg-white p-6">
        <p className="text-sm text-black/55">Plano atual</p>
        <p className="mt-1 text-xl font-bold">{plan.label}</p>
        {trialLeft !== null && workspace.trialEndsAt && (
          <p className="mt-2 text-sm text-black/60">Teste grátis até {fmt(workspace.trialEndsAt)}.</p>
        )}
        <p className="mt-4 text-sm text-black/60">A contratação e a troca de plano não estão disponíveis no app.</p>
      </div>
    </div>
  );
}
