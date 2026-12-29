import Image from "next/image";
import Link from "next/link";
import calendario from "@/assets/painel/calendario.png";
import { EarningsSimulator } from "@/components/affiliates/EarningsSimulator";
import { HeroChat } from "@/components/affiliates/HeroChat";
import { PitchPicker } from "@/components/affiliates/PitchPicker";
import { affiliatePitches, commissionByTier } from "@/components/affiliates/pitch-views";
import { JsonLd } from "@/components/site/JsonLd";
import { IconCheck } from "@/components/site/icons";
import { AFFILIATE_COOKIE_DAYS, COMMISSION_HOLD_DAYS, formatCents, MIN_PAYOUT_CENTS, PAYOUT_DAY } from "@/lib/affiliates-shared";
import { ACTIVE_PLATFORMS } from "@/lib/features";
import { FREE_LIMITS, TIER_ORDER, TIERS, TRIAL_DAYS } from "@/lib/plans";
import { pageMetadata } from "@/lib/seo";
import { breadcrumbLd } from "@/lib/structured-data";

export const metadata = pageMetadata({
  title: "Programa de afiliados: indique e receba por Pix",
  description: `Indique o Postador.site para quem precisa postar nas redes e receba por Pix a 2ª mensalidade de cada cliente, ou 2 mensalidades no plano anual. Grátis para participar.`,
  path: "/afiliados",
});

const min = formatCents(MIN_PAYOUT_CENTS);

const PATH = [
  { t: "Você envia o link", d: `Por mensagem, no seu perfil ou num vídeo. Quem clicar e criar a conta em até ${AFFILIATE_COOKIE_DAYS} dias fica registrado como seu.` },
  { t: "A pessoa testa e assina", d: `São ${TRIAL_DAYS.PRO} dias de teste sem cartão. No mensal, sua comissão nasce na 2ª mensalidade. No anual, já no primeiro pagamento.` },
  { t: `Passam ${COMMISSION_HOLD_DAYS} dias`, d: "É o prazo em que o cliente pode desistir. Depois dele, a comissão fica liberada no seu painel." },
  { t: `Dia ${PAYOUT_DAY}, cai o Pix`, d: `Tudo o que estiver liberado, a partir de ${min}. Se ainda não chegou lá, soma com o mês seguinte.` },
];

const REASONS = [
  { t: "Ninguém precisa decidir na hora", d: `O teste dura ${TRIAL_DAYS.PRO} dias, não pede cartão e não cobra nada sozinho.` },
  { t: "Quem não assina continua usando", d: `Depois do teste existe o plano ${FREE_LIMITS.label}. Se a pessoa assinar mais tarde, a indicação ainda é sua.` },
  { t: "A economia de tempo aparece no primeiro post", d: `Um envio só sai em até ${ACTIVE_PLATFORMS.length} redes. Não precisa explicar muito: é só pedir para testar.` },
  { t: "Serve para um negócio pequeno e para uma agência", d: `Há plano para quem tem uma loja e para quem cuida das redes de ${TIERS.AGENCY.maxCompanies} clientes.` },
];

const FAQ = [
  { q: "Preciso pagar ou ter um plano para participar?", a: "Não. Você só precisa de uma conta no Postador.site, que pode ficar no plano Grátis, um CPF ou CNPJ e uma chave Pix." },
  { q: "Preciso esperar aprovação?", a: "Não. Preencha seus dados, aceite o regulamento e o link aparece na hora." },
  { q: "Ganho todo mês pelo mesmo cliente?", a: "Não. É uma comissão por cliente: a 2ª mensalidade, se ele pagar por mês, ou 2 mensalidades, se pagar o ano." },
  { q: "E se o cliente usar um cupom de desconto?", a: "A comissão é calculada sobre o valor que ele pagou de fato." },
  { q: "Tem limite de indicações?", a: "Não. Cada cliente novo que assinar pelo seu link gera uma comissão." },
  { q: "Vejo quem se cadastrou pelo meu link?", a: "Sim. O painel mostra o começo do nome, a data do cadastro e a situação da comissão. Os outros dados do cliente são privados." },
  { q: "Posso indicar a mim mesmo?", a: "Não. Contas criadas pela própria pessoa ou combinadas só para gerar comissão são canceladas." },
];

export default function AfiliadosPage() {
  const plans = TIER_ORDER.map((t) => ({ id: t, label: TIERS[t].label, ...commissionByTier(t) }));
  const top = plans[plans.length - 1];
  const h2 = "text-balance text-3xl font-black leading-[1.08] tracking-tight md:text-5xl";
  return (
    <>
      <JsonLd data={breadcrumbLd([{ name: "Programa de afiliados", path: "/afiliados" }])} />

      <section className="bg-dots overflow-hidden text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-x-14 gap-y-14 px-6 pb-20 pt-10 md:pt-14 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:pb-24">
          <div className="min-w-0">
            <h1 className="text-balance text-[2.6rem] font-black leading-[1.02] tracking-tight md:text-6xl lg:text-[4.1rem]">Você conhece quem precisa postar mais. Ganhe por indicar.</h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/80 md:text-xl">
              Mande seu link do Postador.site. Quando a pessoa assinar, você recebe de {formatCents(plans[0].monthly)} a {formatCents(top.yearly)} por cliente, direto no Pix.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-x-7 gap-y-5">
              <Link href="/cadastrar?afiliado=1" className="cta anim-pulse rounded-2xl bg-brand px-9 py-5 text-xl font-black text-white hover:bg-brand-dark">Quero meu link</Link>
              <a href="#simulador" className="text-lg font-bold underline decoration-white/40 decoration-2 underline-offset-4 hover:decoration-white">Simular meus ganhos</a>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-white/85">
              {["Grátis para participar", "Link na hora", "Não precisa ser assinante"].map((t) => <li key={t} className="flex items-center gap-2"><IconCheck className="size-4 text-go" />{t}</li>)}
            </ul>
            <p className="mt-6 text-white/70">Já tem conta? <Link href="/entrar?proximo=/app/afiliados" className="font-semibold text-white underline underline-offset-4">Entre e pegue seu link</Link></p>
          </div>
          <HeroChat amount={formatCents(plans[0].yearly)} />
        </div>
      </section>

      <section className="bg-white">
        <div className="mx-auto max-w-6xl px-6 py-20 md:py-28">
          <h2 className={`${h2} max-w-3xl`}>Pense em alguém. A mensagem já está pronta.</h2>
          <p className="mt-4 max-w-2xl text-lg text-black/65">Escolha quem você quer indicar, copie o texto e troque pelo seu link. No seu painel, a mensagem já vem com ele.</p>
          <div className="mt-10"><PitchPicker pitches={affiliatePitches()} /></div>
        </div>
      </section>

      <section id="simulador" className="scroll-mt-4 bg-brand text-white">
        <div className="mx-auto max-w-6xl px-6 py-20 md:py-28">
          <h2 className={`${h2} max-w-3xl`}>Quanto dá para ganhar?</h2>
          <div className="mt-10"><EarningsSimulator plans={plans} /></div>
          <p className="mt-12 max-w-3xl text-[15px] leading-relaxed">
            É um cálculo com os preços de hoje, sem descontos, e não uma promessa de renda. O resultado depende de quantas pessoas assinam e, no mensal, continuam até a 2ª mensalidade. Cada cliente gera uma comissão só.
          </p>
        </div>
      </section>

      <section className="bg-paper">
        <div className="mx-auto max-w-6xl px-6 py-20 md:py-28">
          <h2 className={`${h2} max-w-3xl`}>Do seu link até o Pix</h2>
          <ol className="mt-12 grid gap-x-8 gap-y-10 md:grid-cols-4">
            {PATH.map((s, i) => (
              <li key={s.t} className="relative border-l-4 border-brand/25 pl-6 md:border-l-0 md:border-t-4 md:pl-0 md:pt-7">
                <span aria-hidden className={`absolute -left-[14px] top-0 flex size-6 items-center justify-center rounded-full text-sm font-black md:-top-[14px] md:left-0 ${i === PATH.length - 1 ? "bg-go text-night" : "bg-brand text-white"}`}>{i + 1}</span>
                <h3 className="text-xl font-extrabold leading-snug">{s.t}</h3>
                <p className="mt-2 leading-relaxed text-black/65">{s.d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="bg-white">
        <div className="mx-auto grid max-w-6xl gap-x-16 gap-y-10 px-6 py-20 md:py-28 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <div>
            <h2 className={h2}>É fácil de indicar porque é fácil de testar</h2>
            <p className="mt-5 text-lg leading-relaxed text-black/65">Você não precisa vender nada na conversa. O teste mostra o resultado.</p>
            <p className="mt-5"><Link href="/funcionalidades" className="font-bold text-brand underline underline-offset-4">Ver tudo o que o Postador.site faz</Link></p>
            <Image src={calendario} alt="Calendário do Postador.site com os posts do mês agendados" sizes="(min-width: 1024px) 460px, 100vw" className="mt-8 w-full rounded-2xl border border-black/10" />
          </div>
          <dl className="divide-y divide-black/10 border-y border-black/10">
            {REASONS.map((r) => (
              <div key={r.t} className="py-6">
                <dt className="text-xl font-extrabold">{r.t}</dt>
                <dd className="mt-1.5 leading-relaxed text-black/65">{r.d}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="bg-paper">
        <div className="mx-auto max-w-3xl px-6 py-20 md:py-28">
          <h2 className={h2}>Antes de começar</h2>
          <div className="mt-9 flex flex-col gap-3">
            {FAQ.map((f) => (
              <details key={f.q} className="group rounded-2xl bg-white px-6 py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg font-bold [&::-webkit-details-marker]:hidden">
                  {f.q}<span className="text-2xl font-normal text-brand transition-transform group-open:rotate-45" aria-hidden>+</span>
                </summary>
                <p className="mt-2.5 leading-relaxed text-black/65">{f.a}</p>
              </details>
            ))}
          </div>
          <p className="mt-7"><Link href="/afiliados/regulamento" className="font-bold text-brand underline underline-offset-4">Ler o regulamento completo</Link></p>
        </div>
      </section>

      <section className="bg-dots text-white">
        <div className="mx-auto max-w-4xl px-6 py-20 text-center md:py-28">
          <h2 className={h2}>Quem foi a primeira pessoa que veio à sua cabeça?</h2>
          <p className="mx-auto mt-5 max-w-xl text-lg text-white/80">Pegue seu link e mande para ela hoje.</p>
          <Link href="/cadastrar?afiliado=1" className="cta mt-9 inline-block rounded-2xl bg-brand px-11 py-5 text-xl font-black text-white hover:bg-brand-dark">Quero meu link</Link>
        </div>
      </section>
    </>
  );
}
