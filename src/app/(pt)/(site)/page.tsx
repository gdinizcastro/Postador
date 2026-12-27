import Link from "next/link";
import { Faq } from "@/components/site/Faq";
import { HeroAnimation } from "@/components/site/HeroAnimation";
import { HowItWorks } from "@/components/site/HowItWorks";
import { JsonLd } from "@/components/site/JsonLd";
import { PanelShots } from "@/components/site/PanelShots";
import { PlansSummary } from "@/components/site/PlansSummary";
import { StatsSection } from "@/components/site/StatsSection";
import { IconBuilding, IconCalendar, IconCheck, IconClock, IconLayers, IconPlay, IconShield, IconSparkle, IconWindows } from "@/components/site/icons";
import { ACTIVE_PLATFORMS, networksText } from "@/lib/features";
import { PLATFORM_LABEL } from "@/lib/format";
import { TRIAL_DAYS } from "@/lib/plans";
import { siteGraph } from "@/lib/structured-data";
import type { Platform } from "@/generated/prisma/enums";
import { HOME_LANGUAGES, HOME_TITLE, SITE_DESCRIPTION, pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({ description: SITE_DESCRIPTION, path: "/", fullTitle: HOME_TITLE, languages: HOME_LANGUAGES });

// Ordem em que as redes aparecem no site.
const ORDER: Platform[] = ["INSTAGRAM", "FACEBOOK", "TIKTOK", "YOUTUBE", "PINTEREST", "THREADS", "BLUESKY", "X"];

const ADVANTAGES = [
  { t: "Economize horas toda semana", d: "Faça um envio só e publique em todas as redes. Chega de repetir o mesmo trabalho em cada aplicativo.", Icon: IconClock, color: "#0A6CF0", bg: "#EEF5FF" },
  { t: "Mais controle das suas marcas", d: "Separe as contas por empresa e veja tudo no mesmo painel. Ideal para quem cuida de várias marcas.", Icon: IconBuilding, color: "#14915A", bg: "#ECF9F2" },
  { t: "Nunca mais esqueça de postar", d: "Agende a semana ou o mês inteiro. O Postador.site publica na hora certa, até no feriado.", Icon: IconCalendar, color: "#E8590C", bg: "#FFF3EB" },
  { t: "Legendas com IA", d: "Peça uma sugestão de legenda e hashtags e ajuste do seu jeito antes de agendar.", Icon: IconSparkle, color: "#7A5AF8", bg: "#F4F1FF" },
  { t: "Cada rede no formato certo", d: "Facebook e Instagram saem de forma independente, sem o “compartilhar” de uma rede para outra.", Icon: IconLayers, color: "#D6246E", bg: "#FDEEF4" },
  { t: "Seguro e sem complicação", d: "Não guardamos a senha das suas redes. Você desconecta quando quiser.", Icon: IconShield, color: "#1F2328", bg: "#F1F2F4" },
  { t: "App para Windows", d: "Instale o Postador.site no computador e abra direto da área de trabalho, com o mesmo painel do site.", Icon: IconWindows, color: "#0078D4", bg: "#E8F3FC", href: "/funcionalidades/windows", cta: "Baixar para Windows" },
];

const TRUST = [`${TRIAL_DAYS.PRO} dias grátis`, "Sem cartão de crédito", "Pronto em 1 minuto"];

export default function Home() {
  const platforms = ORDER.filter((p) => ACTIVE_PLATFORMS.includes(p));
  const n = platforms.length;
  return (
    <>
      <JsonLd data={siteGraph()} />
      {/* Primeira dobra */}
      <section className="bg-dots relative overflow-hidden text-white">
        <div aria-hidden className="pointer-events-none absolute -right-40 -top-56 size-[640px] rounded-full bg-[radial-gradient(circle,rgba(10,108,240,.45),rgba(10,108,240,0)_65%)]" />
        <div className="relative mx-auto flex max-w-6xl flex-wrap items-center gap-x-12 gap-y-20 px-6 pb-28 pt-12 md:pt-16">
          <div className="min-w-0 flex-[1_1_480px]">
            <p className="inline-flex items-center gap-2 rounded-full border border-[#8DB8FA]/35 bg-brand/20 px-3.5 py-1.5 text-sm font-semibold text-[#B9D3FC]">
              <span className="size-2 rounded-full bg-go" /> Agendador de posts para {n} redes sociais
            </p>
            <h1 className="mt-6 text-5xl font-black leading-[1.02] tracking-tight md:text-6xl">
              Agende posts em todas as redes sociais <span className="text-brand-light">de uma vez.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/75 md:text-xl">
              Envie a foto ou o vídeo uma vez, escreva a legenda e escolha a hora. O Postador.site é o agendador de posts que publica por você no {networksText(ORDER)}.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-5">
              <Link href="/cadastrar" className="cta anim-pulse rounded-2xl bg-brand px-10 py-5 text-xl font-black tracking-wide text-white hover:bg-brand-dark md:text-2xl">TESTE GRÁTIS</Link>
              <Link href="#como-funciona" className="inline-flex items-center gap-2.5 text-[17px] font-semibold text-white">
                <span className="flex size-11 items-center justify-center rounded-full border-[1.5px] border-white/40"><IconPlay /></span>
                Ver como funciona
              </Link>
            </div>
            <ul className="mt-7 flex flex-wrap gap-x-6 gap-y-2 text-[15px] text-white/80">
              {TRUST.map((t) => <li key={t} className="flex items-center gap-2"><IconCheck className="size-4 text-go" />{t}</li>)}
            </ul>
          </div>
          <div className="min-w-0 flex-[1_1_480px]">
            <HeroAnimation platforms={platforms} />
          </div>
        </div>
        {/* Faixa com as redes passando */}
        <div className="relative overflow-hidden border-t border-white/10 bg-white/[.03] py-4" aria-hidden>
          <div className="anim-marquee flex w-max gap-14 whitespace-nowrap text-xl font-extrabold text-white/45">
            {[...platforms, ...platforms, ...platforms, ...platforms].map((p, i) => <span key={i}>{PLATFORM_LABEL[p]}</span>)}
          </div>
        </div>
      </section>

      {/* Vantagens */}
      <section id="vantagens" className="scroll-mt-6 bg-white">
        <div className="mx-auto max-w-6xl px-6 py-24">
          <p className="text-center text-sm font-extrabold tracking-[.12em] text-brand">VANTAGENS</p>
          <h2 className="mx-auto mt-3 max-w-3xl text-center text-4xl font-black leading-tight tracking-tight md:text-5xl">Menos tempo postando. Mais tempo para o seu negócio.</h2>
          <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {ADVANTAGES.map(({ t, d, Icon, color, bg, href, cta }, i) => (
              <div key={t} className={`lift rounded-3xl p-8 ${i === ADVANTAGES.length - 1 && ADVANTAGES.length % 3 === 1 ? "lg:col-start-2" : ""}`} style={{ background: bg }}>
                <span className="flex size-14 items-center justify-center rounded-2xl text-white" style={{ background: color }}><Icon className="size-7" /></span>
                <h3 className="mt-5 text-xl font-extrabold">{t}</h3>
                <p className="mt-2.5 leading-relaxed text-black/70">{d}</p>
                {href && <Link href={href} className="mt-4 inline-block font-bold" style={{ color }}>{cta} →</Link>}
              </div>
            ))}
          </div>
        </div>
      </section>

      <StatsSection />

      {/* Antes e depois */}
      <section className="bg-[#F2F5FA]">
        <div className="mx-auto max-w-6xl px-6 py-24">
          <h2 className="text-center text-4xl font-black tracking-tight">Sua rotina, antes e depois</h2>
          <div className="mt-12 grid gap-6 md:grid-cols-2">
            <div className="rounded-3xl border border-black/10 bg-white p-8">
              <p className="text-sm font-extrabold tracking-wider text-[#B42318]">SEM O POSTADOR.SITE</p>
              <ul className="mt-5 space-y-3.5 text-black/70">
                <li>Abrir {n} aplicativos, um por um</li>
                <li>Enviar o mesmo vídeo várias vezes</li>
                <li>Lembrar de postar na hora certa, até no fim de semana</li>
                <li>Trocar de login para cada empresa</li>
              </ul>
            </div>
            <div className="rounded-3xl bg-night p-8 text-white">
              <p className="text-sm font-extrabold tracking-wider text-go">COM O POSTADOR.SITE</p>
              <ul className="mt-5 space-y-3.5 text-white/85">
                {["Um envio só, para todas as redes", "Cada rede recebe no formato certo", "Agende a semana inteira de uma vez", "Todas as empresas no mesmo painel"].map((t) => (
                  <li key={t} className="flex gap-2.5"><IconCheck className="mt-1 size-4 flex-none text-go" />{t}</li>
                ))}
              </ul>
              <Link href="/cadastrar" className="cta mt-7 inline-block rounded-xl bg-brand px-6 py-3.5 font-extrabold tracking-wide text-white hover:bg-brand-dark">TESTE GRÁTIS</Link>
            </div>
          </div>
        </div>
      </section>

      {/* Como funciona */}
      <section id="como-funciona" className="scroll-mt-6 bg-white">
        <div className="mx-auto max-w-6xl px-6 py-24">
          <HowItWorks />
        </div>
      </section>

      <PanelShots />
      <PlansSummary />
      <Faq short />

      {/* Chamada final */}
      <section className="bg-brand text-white">
        <div className="mx-auto max-w-4xl px-6 py-24 text-center">
          <h2 className="text-4xl font-black leading-tight tracking-tight md:text-5xl">Sua próxima semana de posts pode ficar pronta hoje.</h2>
          <p className="mt-4 text-lg text-white/85">Crie a conta em 1 minuto e teste grátis por {TRIAL_DAYS.PRO} dias, sem cartão.</p>
          <Link href="/cadastrar" className="mt-9 inline-block rounded-2xl bg-white px-11 py-5 text-xl font-black tracking-wide text-brand shadow-[0_16px_40px_rgba(0,0,0,.25)] transition-transform hover:-translate-y-0.5 md:text-2xl">TESTE GRÁTIS</Link>
        </div>
      </section>
    </>
  );
}
