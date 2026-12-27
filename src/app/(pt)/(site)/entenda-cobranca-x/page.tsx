import Link from "next/link";
import { notFound } from "next/navigation";
import { PlatformIcon } from "@/components/PlatformIcon";
import { XCreditsTable } from "@/components/site/XCreditsPricing";
import { networksText, ACTIVE_PLATFORMS, X_ENABLED } from "@/lib/features";
import { LEGAL } from "@/lib/legal";
import { formatBRL } from "@/lib/plans";
import { pageMetadata } from "@/lib/seo";
import { X_PACK } from "@/lib/x-credits-pack";
import { formatCredits } from "@/lib/x-credits-shared";

export const metadata = pageMetadata({
  title: "Entenda a cobrança do X",
  description: "Por que publicar no X (Twitter) usa créditos à parte no Postador.site, quanto custa cada post e como comprar.",
  path: "/entenda-cobranca-x",
});

// Preços e quantidades vêm da configuração.
const QUESTIONS = [
  { q: "O que conta como link?", a: "Qualquer endereço que o X transforma em link, com ou sem https: “https://loja.com.br”, “loja.com.br” ou “wa.me/55...”. O valor aparece antes de você publicar." },
  { q: "Os créditos vencem?", a: "Não. Eles ficam na sua conta até você usar. Para publicar, é preciso ter um plano pago ou estar no teste grátis." },
  { q: "E se o post der erro?", a: "Se o X não publicar, os créditos voltam para o seu saldo." },
  { q: "Preciso pagar todo mês?", a: "Só se quiser. Você pode comprar pacotes avulsos no Pix, quantos precisar, ou ativar a recarga mensal no cartão e cancelar quando quiser." },
  { q: "Quando os créditos são usados?", a: "Na hora em que o post sai. Ao agendar, só separamos os créditos; se você cancelar antes, nada é gasto." },
];

export default function EntendaCobrancaX() {
  if (!X_ENABLED) notFound();
  const others = ACTIVE_PLATFORMS.filter((p) => p !== "X");
  return (
    <article className="mx-auto max-w-3xl px-6 py-14">
      <PlatformIcon platform="X" size="lg" />
      <h1 className="mt-4 text-4xl font-black tracking-tight">Entenda essa cobrança</h1>
      <p className="mt-4 text-lg leading-relaxed text-black/70">
        Para publicar por você, o Postador.site se conecta à API de cada rede, o canal oficial para aplicativos.
        A API do X é a única que nos cobra para enviar conteúdo, e cobra por post.
      </p>
      <p className="mt-4 text-lg leading-relaxed text-black/70">
        {networksText(others)} não cobram por isso e já estão incluídos no seu plano. Em vez de aumentar o preço para todo mundo,
        deixamos o X à parte: só paga quem usa.
      </p>

      <h2 className="mt-12 text-2xl font-black">Quanto custa</h2>
      <p className="mt-3 text-black/70">O pacote tem <strong>{formatCredits(X_PACK.credits)}</strong> e custa <strong>{formatBRL(X_PACK.priceBRL)}</strong>. Você divide como preferir:</p>
      <div className="mt-5"><XCreditsTable /></div>
      <p className="mt-3 text-sm text-black/60">O post com link usa mais créditos porque o X também cobra bem mais por ele.</p>

      <h2 className="mt-12 text-2xl font-black">Por que não incentivamos essa compra</h2>
      <p className="mt-3 leading-relaxed text-black/70">
        Este pacote não foi criado para dar lucro: o valor cobre o que o X nos cobra, os impostos, as taxas e a manutenção da função.
        Nem incentivamos a compra. É a nossa forma de protestar contra uma prática que, para nós, não faz sentido: cobrar de quem
        leva conteúdo para a própria rede deles.
      </p>
      <p className="mt-4 leading-relaxed text-black/70">
        Criamos essa função apenas para não deixar de atender quem realmente não pode ficar sem o X. Agradecemos a compreensão.
      </p>

      <h2 className="mt-12 text-2xl font-black">Perguntas comuns</h2>
      <dl className="mt-4 divide-y divide-black/10">
        {QUESTIONS.map(({ q, a }) => (
          <div key={q} className="py-4"><dt className="font-bold">{q}</dt><dd className="mt-1 leading-relaxed text-black/70">{a}</dd></div>
        ))}
      </dl>
      <div className="mt-8 flex flex-wrap items-center gap-4">
        <Link href="/app/plano/creditos-x" className="cta rounded-xl bg-brand px-6 py-3 font-bold text-white hover:bg-brand-dark">Comprar créditos</Link>
        <a href={`mailto:${LEGAL.contactEmail}`} className="text-brand underline">Ainda tenho dúvidas</a>
      </div>
    </article>
  );
}
