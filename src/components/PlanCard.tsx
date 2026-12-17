import type { PlanLimits } from "@/lib/plans";
import { formatBRL } from "@/lib/plans";
import { PLATFORM_LABEL } from "@/lib/format";
import { IconCheck } from "@/components/site/icons";

export function planFeatures(plan: PlanLimits) {
  return [
    plan.maxCompanies === 1 ? "1 empresa" : `Até ${plan.maxCompanies} empresas`,
    Number.isFinite(plan.maxSocialAccounts) ? `Até ${plan.maxSocialAccounts} contas conectadas` : "Contas de redes sociais ilimitadas",
    Number.isFinite(plan.maxScheduledAtOnce)
      ? `${plan.maxScheduledAtOnce} agendamentos ao mesmo tempo (a vaga libera quando publica)`
      : "Agendamentos ilimitados (uso justo)",
    `${plan.aiCaptionsPerMonth} legendas com IA por mês`,
    `Arquivos de até ${plan.maxUploadMB} MB`,
    plan.platforms.map((p) => PLATFORM_LABEL[p]).join(", "),
  ];
}

export function PlanCard({ plan, highlight, badge, children }: { plan: PlanLimits; highlight?: boolean; badge?: string; children?: React.ReactNode }) {
  return (
    <div className={`relative flex flex-col gap-5 rounded-3xl bg-white p-8 text-ink ${highlight ? "outline-4 outline-brand shadow-[0_20px_50px_rgba(10,108,240,.18)]" : "border border-black/10"}`}>
      {badge && <span className="absolute -top-3.5 left-8 rounded-full bg-go px-3.5 py-1.5 text-xs font-extrabold text-night">{badge}</span>}
      <div>
        <h3 className="text-xl font-extrabold">{plan.label}</h3>
        <p className="mt-2 text-5xl font-black tracking-tight">
          {plan.priceBRL === 0 ? "R$ 0" : formatBRL(plan.priceBRL)}
          <span className="text-base font-medium tracking-normal text-black/55">{plan.priceBRL === 0 ? " para sempre" : "/mês"}</span>
        </p>
      </div>
      <ul className="space-y-2.5 text-[15px] text-black/80">
        {planFeatures(plan).map((f) => (
          <li key={f} className="flex gap-2.5"><IconCheck className="mt-0.5 size-4 flex-none text-brand" />{f}</li>
        ))}
      </ul>
      {children}
    </div>
  );
}
