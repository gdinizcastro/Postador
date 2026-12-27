import Link from "next/link";
import { IconArrowRight } from "@/components/site/icons";
import { AGENCY_ENABLED, formatBRL, FREE_LIMITS, TIERS, TRIAL_DAYS, type PlanLimits } from "@/lib/plans";

const CARDS: { plan: PlanLimits; text: string; trial: string }[] = [
  { plan: FREE_LIMITS, text: `Para começar: ${FREE_LIMITS.maxSocialAccounts} contas de redes e ${FREE_LIMITS.maxScheduledAtOnce} agendamentos ao mesmo tempo.`, trial: "Sem prazo" },
  { plan: TIERS.PRO, text: `Contas e agendamentos ilimitados para até ${TIERS.PRO.maxCompanies} empresas, com legendas por IA.`, trial: `${TRIAL_DAYS.PRO} dias grátis` },
  { plan: TIERS.PRO_AI, text: `Tudo do ${TIERS.PRO.label}, mais imagens e vídeos com IA e a conexão com o ChatGPT e o Claude.`, trial: `${TRIAL_DAYS.PRO_AI} dias grátis` },
  ...(AGENCY_ENABLED ? [{ plan: TIERS.AGENCY, text: `Equipe de até ${TIERS.AGENCY.maxTeamMembers} pessoas e aprovação dos posts pelo cliente.`, trial: `${TRIAL_DAYS.AGENCY} dias grátis` }] : []),
];

// Resumo dos planos para a home. A comparação completa fica só em /precos, para as duas páginas não se repetirem.
export function PlansSummary() {
  return (
    <section id="planos" className="scroll-mt-6 bg-night text-white">
      <div className="mx-auto max-w-6xl px-6 py-24">
        <h2 className="text-center text-4xl font-black tracking-tight md:text-5xl">Comece grátis e cresça quando precisar</h2>
        <p className="mx-auto mt-4 max-w-2xl text-center text-lg text-white/70">O teste não pede cartão de crédito e nada é cobrado sem você assinar.</p>
        <div className={`mt-12 grid gap-5 sm:grid-cols-2 ${CARDS.length === 4 ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
          {CARDS.map(({ plan, text, trial }) => (
            <div key={plan.label} className="flex flex-col rounded-3xl border border-white/10 bg-white/[.04] p-7">
              <h3 className="text-xl font-extrabold">{plan.label}</h3>
              <p className="mt-2 text-3xl font-black tracking-tight">
                {plan.priceBRL === 0 ? "R$ 0" : <>{formatBRL(plan.priceBRL)}<span className="text-base font-medium tracking-normal text-white/60">/mês</span></>}
              </p>
              <p className="mt-3 flex-1 leading-relaxed text-white/75">{text}</p>
              <p className="mt-4 text-sm font-bold text-go">{trial}</p>
            </div>
          ))}
        </div>
        <div className="mt-10 flex flex-wrap items-center justify-center gap-x-8 gap-y-4">
          <Link href="/precos" className="cta rounded-2xl bg-brand px-8 py-4 text-lg font-black text-white hover:bg-brand-dark">Comparar os planos</Link>
          <Link href="/pro-ia" className="font-semibold text-white/85 hover:text-white">Conheça o {TIERS.PRO_AI.label} <IconArrowRight className="inline size-4" /></Link>
        </div>
      </div>
    </section>
  );
}
