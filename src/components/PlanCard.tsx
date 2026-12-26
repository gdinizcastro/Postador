import { API_LAUNCHED } from "@/lib/api/shared";
import type { PlanLimits } from "@/lib/plans";
import { formatBRL, FREE_LIMITS, YEARLY_MONTHS_CHARGED } from "@/lib/plans";
import { PLATFORM_LABEL } from "@/lib/format";
import { IconCheck } from "@/components/site/icons";
import { APPROVAL_CHANNELS } from "@/lib/approvals-shared";
import { CANVA_SOON_PT } from "@/lib/canva-shared";

export function planFeatures(plan: PlanLimits) {
  return [
    plan.maxCompanies === 1 ? "1 empresa" : `Até ${plan.maxCompanies} empresas`,
    Number.isFinite(plan.maxSocialAccounts) ? `Até ${plan.maxSocialAccounts} contas conectadas` : "Contas de redes sociais ilimitadas",
    Number.isFinite(plan.maxScheduledAtOnce)
      ? `${plan.maxScheduledAtOnce} agendamentos ao mesmo tempo (a vaga libera quando publica)`
      : "Agendamentos ilimitados (uso justo)",
    ...(plan.aiCaptionsPerMonth ? [`${plan.aiCaptionsPerMonth} legendas com IA por mês`] : []),
    ...(plan.aiImagesPerMonth ? [`${plan.aiImagesPerMonth} imagens criadas com IA por mês`] : []),
    ...(plan.aiVideosPerMonth ? [`${plan.aiVideosPerMonth} vídeos curtos (8 s) criados com IA por mês`] : []),
    ...(plan.aiAnalysesPerMonth ? [`${plan.aiAnalysesPerMonth} análises da concorrência por mês`] : []),
    ...(plan.mcp ? ["Conexão com ChatGPT, Claude e n8n (MCP)"] : []),
    ...(API_LAUNCHED && plan.apiPostsPerMonth > 0 ? [`API para o seu site ou sistema (${plan.apiPostsPerMonth.toLocaleString("pt-BR")} posts por mês)`] : []),
    ...(plan.canva ? [`Editar no Canva, com a arte voltando pronta para o post${CANVA_SOON_PT}`] : []),
    ...(plan.maxTeamMembers > 1 ? [`Equipe de até ${plan.maxTeamMembers} pessoas (Administrador, Editor e Leitor)`] : []),
    ...(plan.approvals ? [`Aprovação dos posts pelo cliente ${APPROVAL_CHANNELS}`] : []),
    `Arquivos de até ${plan.maxUploadMB} MB`,
    plan.platforms.filter((p) => p !== "X").map((p) => PLATFORM_LABEL[p]).join(", "),
    ...(plan.platforms.includes("X") ? ["X (Twitter) com créditos comprados à parte"] : []),
  ];
}

const yearly = (p: PlanLimits) => Math.round(p.priceBRL * YEARLY_MONTHS_CHARGED * 100) / 100;

// Preço do card. Dentro de <CycleSwitch>, mostra o mensal ou o anual conforme a escolha (só CSS,
// sem JavaScript: classes cycle-m e cycle-y em globals.css). Sem o seletor, mostra o mensal.
export function PlanPrice({ plan }: { plan: PlanLimits }) {
  if (plan.priceBRL === 0) return <p className="mt-2 text-5xl font-black tracking-tight">R$ 0</p>;
  return (
    <>
      <p className="cycle-m mt-2 flex flex-wrap items-baseline gap-x-1 text-5xl font-black tracking-tight">
        <span className="whitespace-nowrap">{formatBRL(plan.priceBRL)}</span><span className="text-base font-medium tracking-normal text-black/55">/mês</span>
      </p>
      <div className="cycle-y mt-2">
        {/* O valor anual tem mais dígitos: fonte um pouco menor e "/ano" quebra a linha se faltar espaço,
            para o preço nunca vazar do card (ex.: R$ 2.989,00 no plano Agência). */}
        <p className="flex flex-wrap items-baseline gap-x-1 text-[2rem] font-black tracking-tight sm:text-4xl">
          <span className="whitespace-nowrap">{formatBRL(yearly(plan))}</span><span className="text-base font-medium tracking-normal text-black/55">/ano</span>
        </p>
        <p className="mt-1.5 text-sm text-black/60">
          <span className="text-black/40 line-through">{formatBRL(plan.priceBRL * 12)}</span>{" "}
          <strong className="text-emerald-700">2 meses grátis</strong> · sai por {formatBRL(Math.round((yearly(plan) / 12) * 100) / 100)}/mês
        </p>
      </div>
    </>
  );
}

// Plano Grátis: faixa horizontal, junto dos cards dos planos pagos (site e /app/plano).
export function FreePlanStrip({ badge, children }: { badge?: string; children?: React.ReactNode }) {
  return (
    <div className="relative rounded-3xl border border-black/10 bg-white p-8 text-ink">
      {badge && <span className="absolute -top-3.5 left-8 rounded-full bg-go px-3.5 py-1.5 text-xs font-extrabold text-night">{badge}</span>}
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-5">
        <div>
          <h3 className="text-xl font-extrabold">{FREE_LIMITS.label}</h3>
          <PlanPrice plan={FREE_LIMITS} />
          <p className="mt-1 text-sm text-black/60">Sem prazo e sem cartão de crédito.</p>
        </div>
        {children}
      </div>
      <ul className="mt-6 grid gap-x-8 gap-y-2.5 text-[15px] text-black/80 sm:grid-cols-2">
        {planFeatures(FREE_LIMITS).map((f) => (
          <li key={f} className="flex gap-2.5"><IconCheck className="mt-0.5 size-4 flex-none text-brand" />{f}</li>
        ))}
      </ul>
    </div>
  );
}

export function PlanCard({ plan, highlight, badge, children }: { plan: PlanLimits; highlight?: boolean; badge?: string; children?: React.ReactNode }) {
  return (
    <div className={`relative flex flex-col gap-5 rounded-3xl bg-white p-8 text-ink ${highlight ? "outline-4 outline-brand shadow-[0_20px_50px_rgba(10,108,240,.18)]" : "border border-black/10"}`}>
      {badge && <span className="absolute -top-3.5 left-8 rounded-full bg-go px-3.5 py-1.5 text-xs font-extrabold text-night">{badge}</span>}
      <div>
        <h3 className="text-xl font-extrabold">{plan.label}</h3>
        <PlanPrice plan={plan} />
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

// Seletor Mensal / Anual (2 meses grátis). Tudo dentro dele troca entre .cycle-m e .cycle-y.
export function CycleSwitch({ children, dark, defaultYearly }: { children: React.ReactNode; dark?: boolean; defaultYearly?: boolean }) {
  const pill = `cursor-pointer rounded-full px-5 py-2 text-sm font-bold transition-colors ${dark ? "text-white/70" : "text-black/60"}`;
  return (
    <div className="cycles">
      <input type="radio" name="ciclo" id="ciclo-mensal" className="sr-only" defaultChecked={!defaultYearly} />
      <input type="radio" name="ciclo" id="ciclo-anual" className="sr-only" defaultChecked={defaultYearly} />
      <div className="mt-8 flex justify-center">
        <div className={`inline-flex items-center gap-1 rounded-full p-1 ${dark ? "bg-white/10 ring-1 ring-white/15" : "bg-paper ring-1 ring-black/10"}`} role="group" aria-label="Forma de cobrança">
          <label htmlFor="ciclo-mensal" className={`${pill} cycle-pill-m`}>Mensal</label>
          <label htmlFor="ciclo-anual" className={`${pill} cycle-pill-y`}>
            Anual <span className="ml-1 rounded-full bg-go px-2 py-0.5 text-[11px] font-extrabold text-night">2 MESES GRÁTIS</span>
          </label>
        </div>
      </div>
      {children}
    </div>
  );
}
