import Link from "next/link";
import { CycleSwitch, PlanCard } from "@/components/PlanCard";
import { AppIcon } from "@/components/Logo";
import { BusinessPlanner } from "@/components/site/pro-ia/BusinessPlanner";
import { PhotoToWeek } from "@/components/site/pro-ia/art";
import { TimeCalculator } from "@/components/site/pro-ia/TimeCalculator";
import { AnalysisVisual, CaptionAiVisual } from "@/components/site/features/visuals/ia";
import { WeekVisual } from "@/components/site/features/visuals/calendario";
import { McpHero } from "@/components/site/features/visuals/mcp";
import { IconCheck } from "@/components/site/icons";
import { ACTIVE_PLATFORMS, networksText } from "@/lib/features";
import { LEGAL, YOUTUBE_AI_NOTE } from "@/lib/legal";
import { formatBRL, TIERS, TRIAL_DAYS, TRIALS, yearlyMonthlyEquivalent } from "@/lib/plans";
import { PRO_AI_PROMO, promoPrice, promoPriceText } from "@/lib/promo";
import { pageMetadata } from "@/lib/seo";
import type { Platform } from "@/generated/prisma/enums";

// Página de venda do plano do meio (Pro + IA). Fica fora do layout do site, sem menu: o único destino
// é o cadastro com o teste do Pro + IA e o cupom (promo.ts) já aplicado. Preços e limites vêm de src/lib/plans.ts.
const { PRO, PRO_AI } = TIERS;
const TRIAL = TRIALS.PRO_AI;
const DAYS = TRIAL_DAYS.PRO_AI;
const COUPON = PRO_AI_PROMO;
const COUPON_PRICE = formatBRL(promoPrice(COUPON));
const COUPON_WHEN = COUPON.months === 1 ? "1º mês" : `${COUPON.months} primeiros meses`;
const CTA_HREF = `/cadastrar?oferta=${COUPON.code.toLowerCase()}`;
const ORDER: Platform[] = ["INSTAGRAM", "FACEBOOK", "TIKTOK", "YOUTUBE", "PINTEREST", "THREADS", "BLUESKY", "X"];

export const metadata = pageMetadata({
  title: `${PRO_AI.label}: imagens, vídeos e legendas com IA`,
  description: `Transforme a foto do seu produto em imagens, vídeos curtos e legendas com IA e agende tudo em ${ACTIVE_PLATFORMS.length} redes. Teste o ${PRO_AI.label} grátis por ${DAYS} dias, sem cartão.`,
  path: "/pro-ia",
});

const SOLUTIONS = [
  { pain: "“Não tenho foto boa do meu produto.”", t: "Crie imagens com IA", d: "Envie até 4 fotos do seu produto e diga o cenário que imagina.", n: PRO_AI.aiImagesPerMonth, u: "imagens por mês" },
  { pain: "“Não sei gravar nem editar vídeo.”", t: "Dê movimento a uma foto", d: "A IA cria vídeos de 8 segundos, na vertical, para Reels, TikTok e Shorts.", n: PRO_AI.aiVideosPerMonth, u: "vídeos por mês" },
  { pain: "“Travo na hora de escrever a legenda.”", t: "Receba o texto pronto", d: "Escolha o tom. A IA escreve, sugere hashtags e adapta para cada rede.", n: PRO_AI.aiCaptionsPerMonth, u: "usos por mês" },
  { pain: "“Nunca sei o que postar.”", t: "Aprenda com a concorrência", d: "A IA pesquisa o que é público sobre um concorrente e devolve 10 ideias de posts para você.", n: PRO_AI.aiAnalysesPerMonth, u: "análises por mês" },
  { pain: "“Perco tempo repetindo o post em cada rede.”", t: "Envie uma vez só", d: `O mesmo post sai no ${networksText(ORDER)}.`, n: ACTIVE_PLATFORMS.length, u: "redes sociais" },
  { pain: "“Cuido de mais de uma marca e me confundo.”", t: "Separe tudo por empresa", d: "Cada marca com as próprias redes, ideias, calendário e resultados.", n: PRO_AI.maxCompanies, u: "empresas" },
];

const TOOLS = [
  { t: "Legendas no tom da sua marca", d: "Uma versão para cada rede, com hashtags e ortografia corrigida. Você ajusta o que quiser antes de agendar.", v: <CaptionAiVisual /> },
  { t: "O que funciona para o concorrente", d: "Um relatório em português com o que ele publica, com que frequência e onde está a sua oportunidade.", v: <AnalysisVisual /> },
  { t: "A semana inteira à vista", d: "Veja o que sai em cada dia, arraste para mudar a data e deixe o Postador.site publicar, até no feriado.", v: <WeekVisual /> },
  { t: "Agende conversando", d: "Conecte o ChatGPT ou o Claude e peça o agendamento em uma frase. Não funciona com o YouTube.", v: <McpHero /> },
];

const mb = (n: number) => `${n} MB`;
const COMPARE: [string, string | number, string | number][] = [
  ["Imagens com IA por mês", PRO.aiImagesPerMonth, PRO_AI.aiImagesPerMonth],
  ["Vídeos com IA por mês", "Não tem", PRO_AI.aiVideosPerMonth],
  ["Análises da concorrência por mês", "Não tem", PRO_AI.aiAnalysesPerMonth],
  ["Agendar pelo ChatGPT e Claude", "Não tem", "Incluído"],
  ["Empresas", PRO.maxCompanies, PRO_AI.maxCompanies],
  ["Tamanho de cada arquivo", mb(PRO.maxUploadMB), mb(PRO_AI.maxUploadMB)],
];

const FAQ = [
  { q: "Preciso de cartão para testar?", a: `Não. Você cria a conta, ativa o teste do ${PRO_AI.label} e usa por ${DAYS} dias. Nada é cobrado sozinho. Se não assinar, a conta passa para o plano Grátis, com limites menores e sem IA, e nada é apagado.` },
  { q: "O teste tem tudo do plano?", a: `Tem todos os recursos, com menos usos de IA: ${TRIAL.aiImagesPerMonth} imagens, ${TRIAL.aiVideosPerMonth} vídeos e ${TRIAL.aiAnalysesPerMonth} análises. Assinando, você passa para ${PRO_AI.aiImagesPerMonth}, ${PRO_AI.aiVideosPerMonth} e ${PRO_AI.aiAnalysesPerMonth} por mês.` },
  { q: "A IA usa o meu produto de verdade?", a: "Usa a foto que você enviar como referência. Ela pode mudar detalhes, como cores e textos da embalagem, então confira sempre antes de publicar. Nada sai sem você agendar." },
  { q: "Os vídeos têm som?", a: "Não. São vídeos de 8 segundos sem som, criados a partir da sua descrição ou de uma foto. Você também pode enviar e agendar os vídeos que já tem prontos." },
  { q: "O que preciso para conectar o Instagram?", a: "Uma conta profissional (Criador ou Empresa) ligada a uma Página do Facebook. É uma exigência da Meta para publicar por aplicativos." },
  { q: "Como funciona o cupom de desconto?", a: `Ao criar a conta por esta página, o cupom ${COUPON.code} fica guardado nela. Quando você assinar o ${PRO_AI.label} mensal, paga ${promoPriceText(COUPON)}, no cartão ou no Pix. Depois, ${formatBRL(PRO_AI.priceBRL)} por mês. Vale para quem ainda não assinou o Postador.site e não soma com o plano anual, que já tem 2 meses grátis.` },
  { q: "Como posso pagar?", a: `Pelo Mercado Pago, no cartão (renova sozinho) ou no Pix (você renova quando quiser, com aviso por e-mail). Na fatura aparece “${LEGAL.billingName}”.` },
  { q: "Posso cancelar?", a: "Quando quiser, sem multa e sem fidelidade. Você continua usando até o fim do período pago." },
  { q: "A IA mexe no meu YouTube?", a: YOUTUBE_AI_NOTE },
];

const TRIAL_STEPS = [
  { t: "Hoje", d: `Crie a conta e ative os ${DAYS} dias do ${PRO_AI.label}. Não pedimos cartão.` },
  { t: `Durante os ${DAYS} dias`, d: "Conecte as redes, crie com a IA e agende posts de verdade." },
  { t: "No fim do teste", d: "Você decide se assina. Sem assinatura, não há cobrança." },
];

const TRUST = ["Sem cartão de crédito", "Sem cobrança automática", "Cancele quando quiser"];

function Cta({ tone = "blue", className = "" }: { tone?: "blue" | "white"; className?: string }) {
  return (
    <Link href={CTA_HREF} className={`cta inline-block rounded-2xl px-8 py-5 text-center text-xl font-black tracking-tight ${tone === "white" ? "bg-white text-brand-dark" : "bg-brand text-white hover:bg-brand-dark"} ${className}`}>
      Testar grátis por {DAYS} dias
    </Link>
  );
}

// Cupom em formato de bilhete: desconto à esquerda, picote e código à direita.
function Coupon({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`flex items-stretch overflow-hidden rounded-2xl bg-go text-night ${className}`}>
      <p className="flex flex-none items-center whitespace-nowrap px-4 py-3 text-2xl font-black tracking-tight sm:px-5 sm:text-3xl">{COUPON.percentOff}% OFF</p>
      <div className="min-w-0 flex-1 border-l-2 border-dashed border-night/40 px-4 py-3">
        <p className="font-extrabold leading-snug">Cupom {COUPON.code} já aplicado</p>
        <p className="text-sm leading-snug">{children}</p>
      </div>
    </div>
  );
}

const H2 = "text-balance text-4xl font-black leading-[1.05] tracking-tight md:text-5xl";

export default function ProIaPage() {
  return (
    <div className="flex flex-1 flex-col overflow-x-clip pb-20 md:pb-0">
      <main>
        {/* Primeira dobra */}
        <section className="bg-brand text-white">
          <div className="mx-auto max-w-6xl px-5 pb-16 pt-6 sm:px-6 md:pb-20">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <span className="flex size-10 items-center justify-center rounded-xl bg-white"><AppIcon size={36} /></span>
                <span className="text-2xl font-black italic tracking-tight">Postador</span>
              </div>
              <a href="#preco" className="py-3 font-bold underline-offset-4 hover:underline">Ver preço</a>
            </div>
            <div className="mt-10 grid items-center gap-14 lg:grid-cols-[1fr_1.05fr] lg:gap-12">
              <div className="min-w-0">
                <h1 className="text-balance text-[2.75rem] font-black leading-[1.02] tracking-tight sm:text-6xl">Uma foto do seu produto vira uma semana de posts.</h1>
                <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/95 md:text-xl">
                  O Postador.site {PRO_AI.label} cria imagens, vídeos curtos e legendas para o seu negócio e publica em {ACTIVE_PLATFORMS.length} redes na hora marcada. Você só confere e agenda.
                </p>
                <Coupon className="mt-7 max-w-md">{COUPON_WHEN} por <strong>{COUPON_PRICE}</strong> em vez de {formatBRL(PRO_AI.priceBRL)}</Coupon>
                <Cta tone="white" className="mt-5 w-full sm:w-auto" />
                <p className="mt-4 text-white/95">Você só paga se decidir assinar depois do teste.</p>
                <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-[15px]">
                  {TRUST.map((t) => <li key={t} className="flex items-center gap-2"><IconCheck className="size-4" />{t}</li>)}
                </ul>
              </div>
              <PhotoToWeek />
            </div>
          </div>
        </section>

        {/* Problema e solução */}
        <section className="bg-white">
          <div className="mx-auto max-w-6xl px-5 py-20 sm:px-6 md:py-24">
            <h2 className={`${H2} max-w-3xl`}>O que trava as suas redes, resolvido em um lugar só</h2>
            <ul className="mt-12 border-b border-black/12">
              {SOLUTIONS.map((s) => (
                <li key={s.t} className="grid items-center gap-x-10 gap-y-3 border-t border-black/12 py-7 md:grid-cols-[1fr_1.25fr_150px]">
                  <p className="text-lg leading-snug text-black/65">{s.pain}</p>
                  <div>
                    <h3 className="text-2xl font-black tracking-tight">{s.t}</h3>
                    <p className="mt-1 leading-relaxed text-black/70">{s.d}</p>
                  </div>
                  <p className="flex items-baseline gap-2 text-brand md:block md:text-right">
                    <span className="text-5xl font-black leading-none tracking-tight">{s.n}</span>
                    <span className="text-[15px] font-bold md:mt-1 md:block">{s.u}</span>
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* No seu negócio */}
        <section className="bg-[#E3EEFF]">
          <div className="mx-auto max-w-6xl px-5 py-20 sm:px-6 md:py-24">
            <h2 className={H2}>Como fica no seu negócio</h2>
            <p className="mb-8 mt-4 text-lg text-black/70">Escolha o que mais parece com o seu e veja uma semana pronta.</p>
            <BusinessPlanner />
          </div>
        </section>

        {/* Ferramentas por dentro */}
        <section className="bg-white">
          <div className="mx-auto max-w-6xl px-5 py-20 sm:px-6 md:py-24">
            <h2 className={`${H2} max-w-3xl`}>Da ideia ao post publicado, sem trocar de ferramenta</h2>
            <div className="mt-14 grid gap-x-12 gap-y-16 lg:grid-cols-2">
              {TOOLS.map((x) => (
                <div key={x.t} className="min-w-0">
                  <h3 className="text-2xl font-black tracking-tight">{x.t}</h3>
                  <p className="mb-6 mt-2 leading-relaxed text-black/70 lg:min-h-[3.3rem]">{x.d}</p>
                  {x.v}
                </div>
              ))}
            </div>
            <p className="mt-14 text-lg leading-relaxed text-black/75">
              <strong className="text-ink">Também vem no plano:</strong> métricas das redes compatíveis com os melhores posts e horários, mural de ideias, app para Windows e agendamentos ilimitados (uso justo).
            </p>
          </div>
        </section>

        {/* Tempo */}
        <section className="bg-night text-white">
          <div className="mx-auto max-w-6xl px-5 py-20 sm:px-6 md:py-24">
            <h2 className={`${H2} mb-12 max-w-3xl`}>Quanto tempo você gasta repetindo posts?</h2>
            <TimeCalculator maxNetworks={ACTIVE_PLATFORMS.length} />
          </div>
        </section>

        {/* Preço */}
        <section id="preco" className="scroll-mt-4 bg-[#E3EEFF]">
          <div className="mx-auto max-w-6xl px-5 py-20 sm:px-6 md:py-24">
            <h2 className={`${H2} max-w-3xl`}>Menos de R$ {Math.ceil(PRO_AI.priceBRL / 30)} por dia para manter as redes em movimento</h2>
            <div className="mt-6 grid items-start gap-12 lg:grid-cols-[1fr_440px]">
              <div className="min-w-0 lg:pt-8">
                <h3 className="text-2xl font-black tracking-tight">O que muda do {PRO.label} para o {PRO_AI.label}</h3>
                <table className="mt-5 w-full text-left">
                  <thead>
                    <tr className="text-sm">
                      <th scope="col" className="pb-3 font-semibold text-black/60">Recurso</th>
                      <th scope="col" className="w-20 pb-3 text-center font-semibold text-black/60 sm:w-28">{PRO.label}</th>
                      <th scope="col" className="w-24 rounded-t-xl bg-brand py-3 text-center font-extrabold text-white sm:w-32">{PRO_AI.label}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {COMPARE.map(([l, a, b]) => (
                      <tr key={l} className="border-t border-black/10">
                        <th scope="row" className="py-3.5 pr-3 font-semibold">{l}</th>
                        <td className="px-1 text-center text-black/65">{a}</td>
                        <td className="bg-white px-1 text-center text-lg font-black text-brand-dark">{b}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="mt-6 leading-relaxed text-black/70">
                  No anual, sai por {formatBRL(yearlyMonthlyEquivalent("PRO_AI"))} por mês: você paga 10 meses e usa 12. Só quer agendar, sem o estúdio de IA completo?{" "}
                  <Link href="/precos" className="font-bold text-brand-dark underline underline-offset-2">Veja os outros planos</Link>.
                </p>
                <h3 className="mt-12 text-2xl font-black tracking-tight">Como funciona o teste</h3>
                <ol className="mt-5 grid gap-6 sm:grid-cols-3">
                  {TRIAL_STEPS.map((x) => (
                    <li key={x.t} className="border-t-4 border-brand pt-4">
                      <p className="font-extrabold">{x.t}</p>
                      <p className="mt-1 text-[15px] leading-relaxed text-black/70">{x.d}</p>
                    </li>
                  ))}
                </ol>
              </div>
              <CycleSwitch>
                <div className="cycle-m mt-6"><Coupon>{COUPON_WHEN} por <strong>{COUPON_PRICE}</strong>, depois {formatBRL(PRO_AI.priceBRL)}</Coupon></div>
                <p className="cycle-y mt-6 rounded-2xl bg-white px-5 py-4 text-sm leading-relaxed">No anual, o desconto são os <strong>2 meses grátis</strong>. O cupom {COUPON.code} vale no plano mensal.</p>
                <div className="mt-8">
                  <PlanCard plan={PRO_AI} highlight badge={`${DAYS} dias grátis, sem cartão`}>
                    <div>
                      <Cta className="w-full" />
                      <p className="mt-3 text-center text-sm text-black/65">O teste inclui {TRIAL.aiImagesPerMonth} imagens, {TRIAL.aiVideosPerMonth} vídeos e {TRIAL.aiAnalysesPerMonth} análises com IA.</p>
                    </div>
                  </PlanCard>
                </div>
              </CycleSwitch>
            </div>
          </div>
        </section>

        {/* Dúvidas */}
        <section className="bg-white">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 sm:px-6 md:py-24 lg:grid-cols-[1fr_1.7fr]">
            <div>
              <h2 className={H2}>Antes de começar</h2>
              <p className="mt-4 text-lg leading-relaxed text-black/70">Ficou outra dúvida? Escreva para <a href={`mailto:${LEGAL.contactEmail}`} className="font-bold text-brand-dark underline underline-offset-2">{LEGAL.contactEmail}</a>.</p>
            </div>
            <div className="border-b border-black/12">
              {FAQ.map((f, i) => (
                <details key={f.q} open={i === 0} className="group border-t border-black/12 py-5">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg font-bold [&::-webkit-details-marker]:hidden">
                    {f.q}
                    <span className="text-2xl font-normal text-brand transition-transform group-open:rotate-45" aria-hidden>+</span>
                  </summary>
                  <p className="mt-2.5 max-w-2xl leading-relaxed text-black/70">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Chamada final */}
        <section className="bg-brand text-white">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-10 px-5 py-20 sm:px-6">
            <div className="min-w-0 flex-[1_1_420px]">
              <h2 className={H2}>Comece com a foto que já está no seu celular.</h2>
              <p className="mt-4 text-lg text-white/95">Crie a conta, ative o teste e guarde {COUPON.percentOff}% de desconto para quando assinar.</p>
            </div>
            <Cta tone="white" className="w-full sm:w-auto" />
          </div>
        </section>
      </main>

      <footer className="bg-night px-5 py-8 text-center text-sm leading-relaxed text-white/65">
        <p>© {new Date().getFullYear()} {LEGAL.product} · {LEGAL.billingName} · CNPJ {LEGAL.cnpj} · {LEGAL.contactEmail}</p>
        <p className="mt-2 flex justify-center gap-5">
          <Link href="/termos" className="hover:text-white">Termos</Link>
          <Link href="/privacidade" className="hover:text-white">Privacidade</Link>
          <Link href="/suporte" className="hover:text-white">Suporte</Link>
        </p>
      </footer>

      {/* Botão fixo no celular */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-black/10 bg-white p-3 md:hidden">
        <Link href={CTA_HREF} className="block rounded-xl bg-brand py-3.5 text-center text-lg font-black text-white">{DAYS} dias grátis + {COUPON.percentOff}% OFF</Link>
      </div>
    </div>
  );
}
