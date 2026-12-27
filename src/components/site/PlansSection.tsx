import Link from "next/link";
import { CycleSwitch, FreePlanStrip, PlanCard } from "@/components/PlanCard";
import { LEGAL } from "@/lib/legal";
import { AGENCY_ENABLED, FREE_LIMITS, TIERS, TRIAL_DAYS } from "@/lib/plans";

// Grade de planos do site (página inicial e /precos). Toda conta começa no teste grátis e, sem assinar, passa para o plano Grátis.
// Pro (14 dias grátis), Pro + IA (7 dias grátis) e Agência (3 dias grátis), mensal ou anual (2 meses grátis).
// Enquanto AGENCY_ENABLED estiver desligado, o Agência aparece só como "em breve".
export function PlansSection({ title = `Teste grátis por ${TRIAL_DAYS.PRO} dias`, as: H = "h2" }: { title?: string; as?: "h1" | "h2" }) {
  const cta = "cta rounded-2xl py-4 text-center text-lg font-black tracking-wide";
  return (
    <section id="planos" className="scroll-mt-6 bg-night text-white">
      <div className="mx-auto max-w-6xl px-6 py-24">
        <H className="text-center text-4xl font-black tracking-tight md:text-5xl">{title}</H>
        <p className="mx-auto mt-4 max-w-2xl text-center text-lg text-white/70">
          Teste grátis: {TRIAL_DAYS.PRO} dias no {TIERS.PRO.label}
          {AGENCY_ENABLED ? `, ${TRIAL_DAYS.PRO_AI} dias no ${TIERS.PRO_AI.label} ou ${TRIAL_DAYS.AGENCY} dias no ${TIERS.AGENCY.label}` : ` ou ${TRIAL_DAYS.PRO_AI} dias no ${TIERS.PRO_AI.label}`}.{" "}
          <strong className="text-white">Não pedimos cartão de crédito</strong> e nada é cobrado sem você assinar. Se não assinar, você continua no plano {FREE_LIMITS.label}.
        </p>
        <CycleSwitch dark>
          <div className={`mx-auto mt-12 grid items-stretch gap-6 ${AGENCY_ENABLED ? "max-w-6xl md:grid-cols-2 lg:grid-cols-3" : "max-w-4xl md:grid-cols-2"}`}>
            <PlanCard plan={TIERS.PRO} badge={`${TRIAL_DAYS.PRO} DIAS GRÁTIS · SEM CARTÃO`}>
              <div className="mt-auto flex flex-col gap-2.5">
                <Link href="/cadastrar" className={`${cta} anim-pulse bg-brand text-white hover:bg-brand-dark`}>TESTE GRÁTIS POR {TRIAL_DAYS.PRO} DIAS</Link>
                <p className="text-center text-sm text-black/55">Sem cartão de crédito. Sem cobrança automática.</p>
              </div>
            </PlanCard>
            <PlanCard plan={TIERS.PRO_AI} highlight badge={`MAIS COMPLETO · ${TRIAL_DAYS.PRO_AI} DIAS GRÁTIS`}>
              <p className="-mt-2 text-sm text-black/60">Tudo do {TIERS.PRO.label}, mais o estúdio de IA: imagens, vídeos curtos e análise da concorrência prontos para postar.</p>
              <div className="mt-auto flex flex-col gap-2.5">
                <Link href="/cadastrar?plano=pro-ia" className={`${cta} bg-brand text-white hover:bg-brand-dark`}>TESTE GRÁTIS POR {TRIAL_DAYS.PRO_AI} DIAS</Link>
                <Link href="/pro-ia" className="text-center font-bold text-brand hover:underline">Conheça o {TIERS.PRO_AI.label} por dentro</Link>
                <p className="text-center text-sm text-black/55">Sem cartão de crédito. Sem cobrança automática.</p>
              </div>
            </PlanCard>
            {AGENCY_ENABLED && (
              <PlanCard plan={TIERS.AGENCY} badge={`PARA AGÊNCIAS · ${TRIAL_DAYS.AGENCY} DIAS GRÁTIS`}>
                <p className="-mt-2 text-sm text-black/60">Tudo do {TIERS.PRO_AI.label}, mais equipe com permissões e aprovação dos posts pelo seu cliente antes de publicar.</p>
                <div className="mt-auto flex flex-col gap-2.5">
                  <Link href="/cadastrar?plano=agencia" className={`${cta} bg-night text-white hover:bg-night-2`}>TESTE GRÁTIS POR {TRIAL_DAYS.AGENCY} DIAS</Link>
                  <p className="text-center text-sm text-black/55">Sem cartão de crédito. No teste, a IA vem com menos usos.</p>
                </div>
              </PlanCard>
            )}
          </div>
        </CycleSwitch>
        <div className={`mx-auto mt-10 ${AGENCY_ENABLED ? "max-w-6xl" : "max-w-4xl"}`}>
          <FreePlanStrip badge="PARA COMEÇAR SEM PAGAR">
            <div className="flex flex-col gap-2.5">
              <Link href="/cadastrar" className={`${cta} bg-night px-8 text-white hover:bg-night-2`}>CRIAR CONTA GRÁTIS</Link>
              <p className="text-center text-sm text-black/55">Começa com {TRIAL_DAYS.PRO} dias do {TIERS.PRO.label} e depois vira {FREE_LIMITS.label} sozinho.</p>
            </div>
          </FreePlanStrip>
        </div>
        {!AGENCY_ENABLED && (
          <div className="mx-auto mt-6 flex max-w-4xl flex-wrap items-center justify-between gap-4 rounded-3xl border border-dashed border-white/25 bg-night-2 px-8 py-6">
            <div>
              <h3 className="text-lg font-extrabold">Agência <span className="ml-1 rounded-xl bg-brand px-2.5 py-1 align-middle text-xs font-semibold">EM BREVE</span></h3>
              <p className="mt-1 text-[15px] text-white/70">Equipe com permissões e aprovação dos posts pelo cliente por e-mail e WhatsApp.</p>
            </div>
            <a href={`mailto:${LEGAL.contactEmail}?subject=${encodeURIComponent("Quero ser avisado do plano Agência")}`} className="rounded-2xl border border-white/30 px-5 py-3 font-bold text-white hover:border-white/60">Quero ser avisado</a>
          </div>
        )}
        <p className="mt-8 text-center text-[15px] text-white/60">
          Depois do teste: pague no cartão de crédito (renova sozinho) ou no Pix (sem renovação automática, com aviso por e-mail antes de vencer), pelo Mercado Pago e sem fidelidade.
          No plano anual você paga 10 meses e usa 12. Na fatura do cartão, a cobrança aparece como <strong className="text-white">{LEGAL.billingName}</strong>.
        </p>
      </div>
    </section>
  );
}
