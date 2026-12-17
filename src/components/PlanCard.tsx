import type { PlanLimits } from "@/lib/plans";
import { formatBRL } from "@/lib/plans";
import { PLATFORM_LABEL } from "@/lib/format";

export function PlanCard({ plan, highlight, children }: { plan: PlanLimits; highlight?: boolean; children?: React.ReactNode }) {
  const posts = Number.isFinite(plan.maxScheduledAtOnce)
    ? `${plan.maxScheduledAtOnce} agendamentos ao mesmo tempo (a vaga libera quando publica)`
    : "Agendamentos ilimitados (uso justo)";
  return (
    <div className={`rounded-2xl border p-6 flex flex-col gap-4 bg-white ${highlight ? "border-brand shadow-lg" : "border-black/10"}`}>
      <div>
        <h3 className="text-xl font-semibold">{plan.label}</h3>
        <p className="mt-1 text-3xl font-bold">
          {plan.priceBRL === 0 ? "Grátis" : formatBRL(plan.priceBRL)}
          {plan.priceBRL > 0 && <span className="text-base font-normal text-black/60">/mês</span>}
        </p>
      </div>
      <ul className="space-y-2 text-sm text-black/80">
        <li>{plan.maxCompanies === 1 ? "1 empresa" : `Até ${plan.maxCompanies} empresas`}</li>
        <li>Até {plan.maxSocialAccounts} contas conectadas</li>
        <li>{posts}</li>
        <li>Arquivos de até {plan.maxUploadMB} MB</li>
        <li>{plan.aiCaptionsPerMonth} legendas com IA por mês</li>
        <li>{plan.platforms.map((p) => PLATFORM_LABEL[p]).join(", ")}</li>
      </ul>
      {children}
    </div>
  );
}
