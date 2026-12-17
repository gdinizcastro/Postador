import Link from "next/link";
import { PlanCard } from "@/components/PlanCard";
import { LEGAL } from "@/lib/legal";
import { PLANS, TRIAL_DAYS } from "@/lib/plans";

// Grade de planos do site (página inicial e /precos). Sem plano Grátis: teste grátis do Pro, sem cartão.
// Pro + IA e Agência aparecem como "em breve".
export function PlansSection({ title = `Teste grátis por ${TRIAL_DAYS.PRO} dias`, as: H = "h2" }: { title?: string; as?: "h1" | "h2" }) {
  return (
    <section id="planos" className="scroll-mt-6 bg-night text-white">
      <div className="mx-auto max-w-6xl px-6 py-24">
        <H className="text-center text-4xl font-black tracking-tight md:text-5xl">{title}</H>
        <p className="mx-auto mt-4 max-w-2xl text-center text-lg text-white/70">
          Use tudo do {PLANS.PRO.label} por {TRIAL_DAYS.PRO} dias. <strong className="text-white">Não pedimos cartão de crédito</strong> e nada é cobrado
          sem você assinar. No fim do teste, você decide se continua.
        </p>
        <div className="mx-auto mt-14 grid max-w-4xl items-stretch gap-6 md:grid-cols-2">
          <PlanCard plan={PLANS.PRO} highlight badge={`${TRIAL_DAYS.PRO} DIAS GRÁTIS · SEM CARTÃO`}>
            <div className="mt-auto flex flex-col gap-2.5">
              <Link href="/cadastrar" className="cta anim-pulse rounded-2xl bg-brand py-4 text-center text-lg font-black tracking-wide text-white hover:bg-brand-dark">TESTE GRÁTIS POR {TRIAL_DAYS.PRO} DIAS</Link>
              <p className="text-center text-sm text-black/55">Sem cartão de crédito. Sem cobrança automática.</p>
            </div>
          </PlanCard>
          <div className="flex flex-col gap-4 rounded-3xl border border-dashed border-white/25 bg-night-2 p-8">
            <h3 className="text-xl font-extrabold">Pro + IA <span className="ml-1 rounded-xl bg-brand font-semibold px-2.5 py-1 align-middle text-xs">EM BREVE</span></h3>
            <p className="text-[15px] leading-relaxed text-white/70">Imagens e vídeos curtos criados com IA, análise da concorrência e integração com o Canva. Com {TRIAL_DAYS.PRO_AI} dias grátis.</p>
            <h3 className="mt-2 text-xl font-extrabold">Agência <span className="ml-1 rounded-xl bg-brand font-semibold px-2.5 py-1 align-middle text-xs">EM BREVE</span></h3>
            <p className="text-[15px] leading-relaxed text-white/70">Equipe com permissões e aprovação dos posts pelo cliente por e-mail e WhatsApp. Com {TRIAL_DAYS.AGENCY} dias grátis.</p>
            <a href={`mailto:${LEGAL.contactEmail}?subject=${encodeURIComponent("Quero ser avisado dos novos planos")}`} className="mt-auto rounded-2xl border border-white/30 py-3.5 text-center font-bold text-white hover:border-white/60">Quero ser avisado</a>
          </div>
        </div>
        <p className="mt-8 text-center text-[15px] text-white/60">
          Depois do teste: pague no cartão de crédito (renova sozinho) ou no Pix (1 mês por vez, com aviso por e-mail antes de vencer), pelo Mercado Pago e sem fidelidade.
          Na fatura do cartão, a cobrança aparece como <strong className="text-white">{LEGAL.billingName}</strong>.
        </p>
      </div>
    </section>
  );
}
