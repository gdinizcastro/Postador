import type { Metadata } from "next";
import Link from "next/link";
import { AppIcon } from "@/components/Logo";
import { HeroAnimation } from "@/components/site/HeroAnimation";
import { HowItWorks } from "@/components/site/HowItWorks";
import { IconBuilding, IconCalendar, IconCheck, IconClock, IconLayers, IconLock, IconShield, IconSparkle } from "@/components/site/icons";
import { ACTIVE_PLATFORMS, networksText } from "@/lib/features";
import { PLATFORM_LABEL } from "@/lib/format";
import { LEGAL } from "@/lib/legal";
import { formatBRL, TIERS, TRIAL_DAYS } from "@/lib/plans";
import { ADS_PROMO, promoPrice } from "@/lib/promo";
import type { Platform } from "@/generated/prisma/enums";

// Página de oferta para campanhas do Google Ads. Regras (pedido do Gustavo, 17/12/2026):
// - fora do layout do site: sem menu, sem rodapé com links, o único destino é o cadastro → checkout;
// - nenhuma outra página do site aponta para cá;
// - fora do Google (noindex) para não competir com a home nem vazar a oferta na busca orgânica.
export const metadata: Metadata = {
  title: `${TRIAL_DAYS.PRO} dias grátis + ${ADS_PROMO.percentOff}% OFF por ${ADS_PROMO.months} meses`,
  description: `Agende e publique em todas as redes sociais de um lugar só. Teste grátis por ${TRIAL_DAYS.PRO} dias e pague metade por ${ADS_PROMO.months} meses.`,
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
};

const ORDER: Platform[] = ["INSTAGRAM", "FACEBOOK", "TIKTOK", "YOUTUBE", "PINTEREST", "THREADS", "BLUESKY", "X"];
const CTA_HREF = `/cadastrar?oferta=${ADS_PROMO.code.toLowerCase()}`;
const HOT = "#FF4D1A";

const ADVANTAGES = [
  { t: "Horas livres toda semana", d: "Um envio só publica em todas as redes. Pare de repetir o mesmo trabalho em cada aplicativo.", Icon: IconClock },
  { t: "Agende o mês inteiro", d: "Deixe a semana ou o mês pronto. O Postador publica sozinho na hora certa, até no feriado.", Icon: IconCalendar },
  { t: "Várias marcas, um painel", d: "Cada empresa com as suas contas, tudo no mesmo lugar. Perfeito para quem cuida de mais de um negócio.", Icon: IconBuilding },
  { t: "Legendas e hashtags com IA", d: "Peça uma sugestão de legenda e ajuste do seu jeito em segundos.", Icon: IconSparkle },
  { t: "Cada rede no formato certo", d: "Facebook e Instagram saem de forma independente, sem o “compartilhar” de uma rede para outra.", Icon: IconLayers },
  { t: "Seguro de verdade", d: "Não guardamos a senha das suas redes. As conexões usam o acesso oficial de cada rede.", Icon: IconShield },
];

// Prova social. Coloque aqui só depoimentos REAIS de clientes (com autorização). Enquanto a lista
// estiver vazia, a seção mostra apenas fatos verificáveis do produto.
const TESTIMONIALS: { quote: string; name: string; role: string }[] = [];

function Cta({ children = "QUERO MEU DESCONTO", className = "" }: { children?: React.ReactNode; className?: string }) {
  return (
    <Link
      href={CTA_HREF}
      className={`anim-pulse-hot inline-block rounded-2xl px-9 py-5 text-center text-xl font-black tracking-wide text-white transition-transform hover:-translate-y-0.5 md:text-2xl ${className}`}
      style={{ background: HOT }}
    >
      {children}
    </Link>
  );
}

function PriceBox({ dark = false }: { dark?: boolean }) {
  const full = TIERS.PRO.priceBRL;
  const promo = promoPrice(ADS_PROMO);
  return (
    <div className={`relative rounded-3xl p-7 ${dark ? "bg-white text-ink" : "bg-night text-white"} shadow-[0_30px_70px_rgba(0,0,0,.35)]`}>
      <span className="anim-wiggle absolute -right-3 -top-5 rounded-2xl px-4 py-2 text-lg font-black text-white shadow-lg" style={{ background: HOT }}>
        -{ADS_PROMO.percentOff}%
      </span>
      <p className={`text-sm font-extrabold tracking-[.14em] ${dark ? "text-brand" : "text-[#8DB8FA]"}`}>PLANO {TIERS.PRO.label.toUpperCase()}</p>
      <p className="mt-3 text-lg">
        <span className={`line-through ${dark ? "text-black/40" : "text-white/45"}`}>de {formatBRL(full)}/mês</span>
      </p>
      <p className="mt-1 flex items-end gap-2">
        <span className="text-6xl font-black leading-none tracking-tight">{formatBRL(promo)}</span>
        <span className={`pb-1.5 text-lg font-semibold ${dark ? "text-black/55" : "text-white/60"}`}>/mês</span>
      </p>
      <p className={`mt-2 font-semibold ${dark ? "text-black/70" : "text-white/80"}`}>nos {ADS_PROMO.months} primeiros meses</p>
      <ul className={`mt-5 space-y-2.5 text-[15px] ${dark ? "text-black/75" : "text-white/85"}`}>
        {[
          `${TRIAL_DAYS.PRO} dias grátis antes de pagar qualquer coisa`,
          `${TIERS.PRO.maxCompanies} empresas e contas de redes ilimitadas`,
          "Agendamentos ilimitados",
          "Legendas com IA",
          "Cancele quando quiser, sem multa",
        ].map((t) => (
          <li key={t} className="flex gap-2.5"><IconCheck className="mt-1 size-4 flex-none text-go" />{t}</li>
        ))}
      </ul>
      <p className={`mt-5 rounded-xl px-4 py-3 text-sm font-bold ${dark ? "bg-[#FFF3EB] text-[#7A2E0B]" : "bg-white/10 text-white"}`}>
        Você economiza {formatBRL((full - promo) * ADS_PROMO.months)} nos {ADS_PROMO.months} primeiros meses.
      </p>
    </div>
  );
}

export default function OfertaPage() {
  const platforms = ORDER.filter((p) => ACTIVE_PLATFORMS.includes(p));
  const n = platforms.length;
  const promo = promoPrice(ADS_PROMO);
  const offer = `${TRIAL_DAYS.PRO} DIAS GRÁTIS + ${ADS_PROMO.percentOff}% OFF POR ${ADS_PROMO.months} MESES`;

  return (
    <div className="flex flex-1 flex-col pb-24 md:pb-0">
      {/* Faixa da oferta, correndo */}
      <div className="overflow-hidden py-2.5 text-white" style={{ background: HOT }} aria-label={`Oferta exclusiva: ${offer}`}>
        <div className="anim-marquee flex w-max gap-10 whitespace-nowrap text-sm font-black tracking-wider" aria-hidden>
          {Array.from({ length: 8 }, (_, i) => <span key={i}>🔥 OFERTA EXCLUSIVA DESTA PÁGINA · {offer}</span>)}
        </div>
      </div>

      {/* Primeira dobra */}
      <section className="bg-dots relative overflow-hidden text-white">
        <div aria-hidden className="pointer-events-none absolute -left-40 -top-40 size-[560px] rounded-full bg-[radial-gradient(circle,rgba(255,77,26,.35),rgba(255,77,26,0)_65%)]" />
        <div aria-hidden className="pointer-events-none absolute -right-40 bottom-0 size-[640px] rounded-full bg-[radial-gradient(circle,rgba(10,108,240,.45),rgba(10,108,240,0)_65%)]" />
        <div className="relative mx-auto max-w-6xl px-6 pb-20 pt-8">
          <div className="flex items-center gap-2.5">
            <span className="flex size-10 items-center justify-center rounded-xl bg-white"><AppIcon size={36} /></span>
            <span className="text-2xl font-black italic tracking-tight">Postador</span>
          </div>

          <div className="mt-12 flex flex-wrap items-center gap-x-12 gap-y-14">
            <div className="min-w-0 flex-[1_1_480px]">
              <p className="inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-black tracking-wide text-white" style={{ background: HOT }}>
                ⚡ SÓ PARA QUEM CHEGOU POR ESTA PÁGINA
              </p>
              <h1 className="mt-6 text-5xl font-black leading-[1.02] tracking-tight md:text-6xl">
                Poste em {n} redes com um clique.{" "}
                <span style={{ color: HOT }}>Pague metade.</span>
              </h1>
              <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/80 md:text-xl">
                Teste o Postador {TIERS.PRO.label} <strong className="text-white">grátis por {TRIAL_DAYS.PRO} dias</strong>, sem cartão.
                Gostou? Os {ADS_PROMO.months} primeiros meses saem por <strong className="text-white">{formatBRL(promo)}/mês</strong> em vez de {formatBRL(TIERS.PRO.priceBRL)}.
              </p>
              <div className="mt-9">
                <Cta>QUERO {TRIAL_DAYS.PRO} DIAS GRÁTIS + {ADS_PROMO.percentOff}% OFF</Cta>
              </div>
              <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-[15px] text-white/80">
                {["Sem cartão para testar", "Cancele quando quiser", "Pronto em 1 minuto"].map((t) => (
                  <li key={t} className="flex items-center gap-2"><IconCheck className="size-4 text-go" />{t}</li>
                ))}
              </ul>
            </div>
            <div className="min-w-0 flex-[1_1_420px]">
              <HeroAnimation platforms={platforms} />
            </div>
          </div>
        </div>
        <div className="relative overflow-hidden border-t border-white/10 bg-white/[.03] py-4" aria-hidden>
          <div className="anim-marquee flex w-max gap-14 whitespace-nowrap text-xl font-extrabold text-white/45">
            {[...platforms, ...platforms, ...platforms, ...platforms].map((p, i) => <span key={i}>{PLATFORM_LABEL[p]}</span>)}
          </div>
        </div>
      </section>

      {/* Oferta em números */}
      <section className="bg-white">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-6 py-20 md:grid-cols-2">
          <div>
            <p className="text-sm font-extrabold tracking-[.12em]" style={{ color: HOT }}>A OFERTA</p>
            <h2 className="mt-3 text-4xl font-black leading-tight tracking-tight md:text-5xl">Duas vantagens que você não encontra na página de planos.</h2>
            <ol className="mt-8 space-y-5">
              <li className="flex gap-4">
                <span className="flex size-12 flex-none items-center justify-center rounded-2xl bg-brand text-xl font-black text-white">1</span>
                <div>
                  <p className="text-xl font-extrabold">{TRIAL_DAYS.PRO} dias grátis, sem cartão</p>
                  <p className="mt-1 text-black/65">Use tudo do {TIERS.PRO.label}. Nada é cobrado sozinho no fim do teste.</p>
                </div>
              </li>
              <li className="flex gap-4">
                <span className="flex size-12 flex-none items-center justify-center rounded-2xl text-xl font-black text-white" style={{ background: HOT }}>2</span>
                <div>
                  <p className="text-xl font-extrabold">{ADS_PROMO.percentOff}% OFF nos {ADS_PROMO.months} primeiros meses</p>
                  <p className="mt-1 text-black/65">Ao assinar, você paga {formatBRL(promo)}/mês por {ADS_PROMO.months} meses, no cartão ou no Pix. Depois, o preço normal de {formatBRL(TIERS.PRO.priceBRL)}/mês.</p>
                </div>
              </li>
            </ol>
            <Cta className="mt-9" />
          </div>
          <PriceBox />
        </div>
      </section>

      {/* Vantagens */}
      <section className="bg-[#F2F5FA]">
        <div className="mx-auto max-w-6xl px-6 py-20">
          <p className="text-center text-sm font-extrabold tracking-[.12em] text-brand">VANTAGENS</p>
          <h2 className="mx-auto mt-3 max-w-3xl text-center text-4xl font-black leading-tight tracking-tight md:text-5xl">Menos tempo postando. Mais tempo vendendo.</h2>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {ADVANTAGES.map(({ t, d, Icon }) => (
              <div key={t} className="lift rounded-3xl bg-white p-7">
                <span className="flex size-12 items-center justify-center rounded-2xl bg-brand text-white"><Icon className="size-6" /></span>
                <h3 className="mt-4 text-xl font-extrabold">{t}</h3>
                <p className="mt-2 leading-relaxed text-black/70">{d}</p>
              </div>
            ))}
          </div>
          <div className="mt-12 grid gap-6 md:grid-cols-2">
            <div className="rounded-3xl border border-black/10 bg-white p-8">
              <p className="text-sm font-extrabold tracking-wider text-[#B42318]">SEM O POSTADOR</p>
              <ul className="mt-5 space-y-3 text-black/70">
                <li>✕ Abrir {n} aplicativos, um por um</li>
                <li>✕ Enviar o mesmo vídeo várias vezes</li>
                <li>✕ Lembrar de postar até no fim de semana</li>
                <li>✕ Trocar de login para cada empresa</li>
              </ul>
            </div>
            <div className="rounded-3xl bg-night p-8 text-white">
              <p className="text-sm font-extrabold tracking-wider text-go">COM O POSTADOR</p>
              <ul className="mt-5 space-y-3 text-white/85">
                {["Um envio só, para todas as redes", "Cada rede recebe no formato certo", "A semana inteira agendada de uma vez", "Todas as empresas no mesmo painel"].map((t) => (
                  <li key={t} className="flex gap-2.5"><IconCheck className="mt-1 size-4 flex-none text-go" />{t}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Como funciona */}
      <section className="bg-white">
        <div className="mx-auto max-w-6xl px-6 py-20">
          <HowItWorks />
          <div className="mt-12 text-center"><Cta /></div>
        </div>
      </section>

      {/* Prova social */}
      <section className="bg-dots text-white">
        <div className="mx-auto max-w-6xl px-6 py-20">
          <p className="text-center text-sm font-extrabold tracking-[.12em] text-[#8DB8FA]">POR QUE CONFIAR</p>
          <h2 className="mx-auto mt-3 max-w-3xl text-center text-4xl font-black leading-tight tracking-tight md:text-5xl">Feito no Brasil, com o acesso oficial de cada rede.</h2>
          {TESTIMONIALS.length > 0 && (
            <div className="mt-12 grid gap-5 md:grid-cols-3">
              {TESTIMONIALS.map((t) => (
                <figure key={t.name} className="rounded-3xl bg-white/[.06] p-7 ring-1 ring-white/10">
                  <p className="text-[#F5C451]" aria-label="5 estrelas">★★★★★</p>
                  <blockquote className="mt-3 leading-relaxed text-white/85">“{t.quote}”</blockquote>
                  <figcaption className="mt-5 text-sm"><strong>{t.name}</strong><span className="block text-white/55">{t.role}</span></figcaption>
                </figure>
              ))}
            </div>
          )}
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { big: `${n} redes`, small: `${networksText(platforms)}, num painel só` },
              { big: "Conexão oficial", small: "Publicamos pelas APIs oficiais das redes. Sua senha nunca passa por aqui." },
              { big: "Mercado Pago", small: `Pagamento seguro no cartão ou Pix. Na fatura aparece “${LEGAL.billingName}”.` },
              { big: "Suporte em português", small: `Fale com a gente em ${LEGAL.contactEmail}.` },
            ].map((f) => (
              <div key={f.big} className="rounded-3xl bg-white/[.06] p-7 ring-1 ring-white/10">
                <p className="text-2xl font-black">{f.big}</p>
                <p className="mt-2 text-sm leading-relaxed text-white/70">{f.small}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Garantia + dúvidas */}
      <section className="bg-white">
        <div className="mx-auto grid max-w-6xl gap-12 px-6 py-20 md:grid-cols-[1fr_1.2fr]">
          <div className="self-start rounded-3xl bg-[#ECF9F2] p-8">
            <span className="flex size-14 items-center justify-center rounded-2xl bg-[#14915A] text-white"><IconLock className="size-7" /></span>
            <h2 className="mt-5 text-3xl font-black tracking-tight">Risco zero para você</h2>
            <p className="mt-3 leading-relaxed text-black/70">
              Você testa {TRIAL_DAYS.PRO} dias sem cadastrar cartão. Se não gostar, é só não assinar: nada é cobrado.
              Se assinar, cancela quando quiser, sem multa, e continua no {TIERS.PRO.label} até o fim do mês pago.
            </p>
          </div>
          <div className="flex flex-col gap-3">
            {[
              { q: "Como eu ganho o desconto?", a: `Clique em um dos botões desta página e crie sua conta. A oferta fica guardada nela: quando você assinar, os ${ADS_PROMO.months} primeiros meses saem com ${ADS_PROMO.percentOff}% de desconto.` },
              { q: "Preciso pagar para testar?", a: `Não. O teste de ${TRIAL_DAYS.PRO} dias é sem cartão. Se você assinar durante o teste, a primeira cobrança só acontece quando o teste acabar.` },
              { q: "E depois dos 3 meses?", a: `O ${TIERS.PRO.label} volta ao preço normal de ${formatBRL(TIERS.PRO.priceBRL)}/mês. Sem fidelidade: você pode cancelar a qualquer momento.` },
              { q: "Posso pagar com Pix?", a: `Sim. No Pix você paga um mês por vez, e cada um dos ${ADS_PROMO.months} primeiros meses sai por ${formatBRL(promo)}.` },
              { q: "O Instagram precisa ser conta profissional?", a: "Sim. A Meta só permite publicar por aplicativos em contas profissionais (Criador ou Empresa) ligadas a uma Página do Facebook." },
            ].map((f, i) => (
              <details key={f.q} open={i === 0} className="group rounded-2xl bg-paper px-6 py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg font-bold [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <span className="text-2xl font-normal text-brand transition-transform group-open:rotate-45" aria-hidden>+</span>
                </summary>
                <p className="mt-2.5 leading-relaxed text-black/65">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Chamada final */}
      <section className="text-white" style={{ background: HOT }}>
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-6 py-20 md:grid-cols-[1.2fr_1fr]">
          <div>
            <h2 className="text-4xl font-black leading-tight tracking-tight md:text-5xl">Comece hoje. Pague metade por {ADS_PROMO.months} meses.</h2>
            <p className="mt-4 text-lg text-white/90">Crie sua conta em 1 minuto, teste {TRIAL_DAYS.PRO} dias grátis e garanta {formatBRL(promo)}/mês quando assinar.</p>
            <Link href={CTA_HREF} className="mt-9 inline-block rounded-2xl bg-white px-10 py-5 text-xl font-black tracking-wide shadow-[0_16px_40px_rgba(0,0,0,.25)] transition-transform hover:-translate-y-0.5 md:text-2xl" style={{ color: HOT }}>
              QUERO MEU DESCONTO
            </Link>
          </div>
          <PriceBox dark />
        </div>
      </section>

      <footer className="bg-night px-6 py-8 text-center text-sm text-white/50">
        © {new Date().getFullYear()} {LEGAL.product} · {LEGAL.billingName} · CNPJ {LEGAL.cnpj} · {LEGAL.contactEmail} ·{" "}
        <Link href="/documentacao" className="hover:text-white">Documentação</Link>
      </footer>

      {/* Botão fixo no celular */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-black/10 bg-white/95 p-3 backdrop-blur md:hidden">
        <Link href={CTA_HREF} className="block rounded-xl py-3.5 text-center font-black tracking-wide text-white" style={{ background: HOT }}>
          {TRIAL_DAYS.PRO} DIAS GRÁTIS + {ADS_PROMO.percentOff}% OFF
        </Link>
      </div>
    </div>
  );
}
