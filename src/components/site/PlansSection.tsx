import Link from "next/link";
import { PlanCard } from "@/components/PlanCard";
import { LEGAL } from "@/lib/legal";
import { PLANS } from "@/lib/plans";

// Grade de planos do site (página inicial e /precos). Pro + IA e Agência aparecem como "em breve".
export function PlansSection({ title = "Comece grátis hoje", as: H = "h2" }: { title?: string; as?: "h1" | "h2" }) {
  return (
    <section id="planos" className="scroll-mt-6 bg-night text-white">
      <div className="mx-auto max-w-6xl px-6 py-24">
        <H className="text-center text-4xl font-black tracking-tight md:text-5xl">{title}</H>
        <p className="mx-auto mt-4 max-w-2xl text-center text-lg text-white/70">
          O plano Grátis não expira e não pede cartão. Quando o seu negócio crescer, passe para o {PLANS.PRO.label}.
        </p>
        <div className="mt-14 grid items-stretch gap-6 md:grid-cols-3">
          <PlanCard plan={PLANS.FREE} highlight badge="COMECE POR AQUI">
            <Link href="/cadastrar" className="cta anim-pulse mt-auto rounded-2xl bg-brand py-4 text-center text-lg font-black tracking-wide text-white hover:bg-brand-dark">TESTE GRÁTIS</Link>
          </PlanCard>
          <PlanCard plan={PLANS.PRO}>
            <Link href="/cadastrar?plano=pro" className="mt-auto rounded-2xl bg-night py-4 text-center font-extrabold text-white hover:bg-black">Assinar o {PLANS.PRO.label}</Link>
          </PlanCard>
          <div className="flex flex-col gap-4 rounded-3xl border border-dashed border-white/25 bg-night-2 p-8">
            <h3 className="text-xl font-extrabold">Pro + IA <span className="ml-1 rounded-xl bg-brand font-semibold px-2.5 py-1 align-middle text-xs">EM BREVE</span></h3>
            <p className="text-[15px] leading-relaxed text-white/70">Imagens e vídeos curtos criados com IA, análise da concorrência e integração com o Canva.</p>
            <h3 className="mt-2 text-xl font-extrabold">Agência <span className="ml-1 rounded-xl bg-brand font-semibold px-2.5 py-1 align-middle text-xs">EM BREVE</span></h3>
            <p className="text-[15px] leading-relaxed text-white/70">Equipe com permissões e aprovação dos posts pelo cliente por e-mail e WhatsApp.</p>
            <a href={`mailto:${LEGAL.contactEmail}?subject=${encodeURIComponent("Quero ser avisado dos novos planos")}`} className="mt-auto rounded-2xl border border-white/30 py-3.5 text-center font-bold text-white hover:border-white/60">Quero ser avisado</a>
          </div>
        </div>
        <p className="mt-8 text-center text-[15px] text-white/60">
          Pagamento mensal pelo Mercado Pago, sem fidelidade. Na fatura do cartão, a cobrança aparece como <strong className="text-white">{LEGAL.billingName}</strong>.
        </p>
      </div>
    </section>
  );
}
