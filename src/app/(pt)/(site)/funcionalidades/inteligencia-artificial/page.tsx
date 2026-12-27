import Link from "next/link";
import { FeaturePage } from "@/components/site/features/FeaturePage";
import { AiHero, AnalysisVisual, CaptionAiVisual, ImagesVisual, VideoVisual } from "@/components/site/features/visuals/ia";
import { TIERS } from "@/lib/plans";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Funções de IA para redes sociais",
  description: "Legendas e hashtags com IA, imagens e vídeos curtos criados a partir de uma descrição ou de fotos do seu produto, e análise da concorrência. Tudo dentro do Postador.site.",
  path: "/funcionalidades/inteligencia-artificial",
});

export default function IaPage() {
  const { PRO, PRO_AI } = TIERS;
  return (
    <FeaturePage
      slug="inteligencia-artificial"
      eyebrow="Inteligência artificial"
      title={<>A IA escreve, cria e pesquisa. <span className="text-brand-light">Você só aprova.</span></>}
      lead="Legendas no tom da sua marca, hashtags, imagens, vídeos curtos e uma análise do que a concorrência está postando. Tudo no mesmo lugar onde você agenda."
      hero={<AiHero />}
      action={<Link href="/pro-ia" className="font-bold text-brand-light underline underline-offset-4 hover:text-white">Conheça o plano {PRO_AI.label}</Link>}
      blocks={[
        {
          kicker: "Legendas e hashtags",
          title: "Legendas prontas no tom certo",
          text: "Descreva o post e escolha o tom: descontraído, profissional, divertido, inspirador ou promocional. A IA escreve, adapta para cada rede, corrige a ortografia e sugere hashtags.",
          bullets: [`${PRO.aiCaptionsPerMonth} usos por mês já no plano ${PRO.label}`, "Uma versão para cada rede com um clique", "Você escolhe quais hashtags entram"],
          visual: <CaptionAiVisual />,
        },
        {
          kicker: "Imagens",
          title: "Imagens novas a partir de uma frase ou de uma foto sua",
          text: "Sem banco de imagens nem designer para tudo: descreva a cena e a IA cria a imagem. Quer o seu produto de verdade no post? Envie até 4 fotos de referência (o produto, a loja, o logo) e peça, por exemplo, \"este bolo numa mesa de festa\".",
          bullets: [`${PRO.aiImagesPerMonth} imagens por mês no ${PRO.label}`, `${PRO_AI.aiImagesPerMonth} imagens por mês no ${PRO_AI.label}`, "Até 4 fotos de referência por imagem"],
          visual: <ImagesVisual />,
        },
        {
          kicker: "Vídeos",
          title: "Vídeos curtos para Reels, TikTok e Shorts",
          text: "A IA cria um vídeo de 8 segundos a partir da sua descrição, ou dá vida a uma foto sua: envie a foto do produto e ela vira o começo do vídeo, com o movimento que você descrever. Leva alguns minutos e você pode sair da página enquanto ele fica pronto.",
          bullets: [`${PRO_AI.aiVideosPerMonth} vídeos por mês no ${PRO_AI.label}`, "Anime a foto do seu produto", "Formato em pé, pronto para as redes de vídeo"],
          visual: <VideoVisual />,
        },
        {
          kicker: "Concorrência",
          title: "Descubra o que funciona para a concorrência",
          text: "Diga quem você quer analisar e a IA pesquisa o que é público na internet: o que mais funciona, com que frequência postam e onde estão as oportunidades para você.",
          bullets: [`${PRO_AI.aiAnalysesPerMonth} análises por mês no ${PRO_AI.label}`, "Relatório em português, direto ao ponto"],
          visual: <AnalysisVisual />,
        },
      ]}
      faq={[
        { q: "Em quais planos tem IA?", a: `As legendas com IA estão em todos os planos. O ${PRO.label} também cria ${PRO.aiImagesPerMonth} imagens por mês. Vídeos, análise da concorrência e mais imagens ficam no ${PRO_AI.label}.` },
        { q: "Posso usar fotos do meu produto?", a: "Pode. Nas imagens, envie até 4 fotos de referência e a IA cria a cena com elas. Nos vídeos, envie uma foto e ela vira o começo do vídeo. A IA pode mudar pequenos detalhes, como cores ou textos da embalagem, então confira antes de publicar." },
        { q: "O que acontece quando acaba o limite do mês?", a: "A função volta no mês seguinte. Criações que dão erro não contam no limite." },
        { q: "Posso publicar direto o que a IA criou?", a: "Pode, mas confira antes: a IA pode errar. Você sempre revisa a legenda e a mídia antes de agendar." },
      ]}
      closing="Deixe a IA fazer a parte chata dos seus posts."
    />
  );
}
