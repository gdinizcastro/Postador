import { FeaturePage } from "@/components/site/features/FeaturePage";
import { FormatsVisual, IndependentVisual, PreviewVisual, PublishHero, StatusVisual } from "@/components/site/features/visuals/publicar";
import { ACTIVE_PLATFORMS, networksText } from "@/lib/features";
import type { Platform } from "@/generated/prisma/enums";
import { pageMetadata } from "@/lib/seo";

const ORDER: Platform[] = ["INSTAGRAM", "FACEBOOK", "TIKTOK", "YOUTUBE", "PINTEREST", "THREADS", "BLUESKY", "X"];

export const metadata = pageMetadata({
  title: "Agendar posts em todas as redes de uma vez",
  description: `Envie a foto ou o vídeo uma vez e agende no ${networksText(ORDER)}. Reels, Stories e Shorts no formato certo, com pré-visualização e agendamento.`,
  path: "/funcionalidades/publicar",
});

export default function PublicarPage() {
  const platforms = ORDER.filter((p) => ACTIVE_PLATFORMS.includes(p));
  return (
    <FeaturePage
      slug="publicar"
      eyebrow="Publicação em várias redes"
      title={<>Um envio só. <span className="text-brand-light">Todas as redes.</span></>}
      lead={<>Escolha a foto ou o vídeo, escreva a legenda e marque onde publicar. O Postador.site manda para o {networksText(ORDER)}, agora ou na hora que você escolher.</>}
      hero={<PublishHero platforms={platforms} />}
      blocks={[
        {
          kicker: "Formato certo",
          title: "Reels, Stories e Shorts sem dor de cabeça",
          text: "Cada rede tem as suas regras. Você escolhe o formato e o Postador.site avisa o que cada uma aceita, para o post não ser recusado na hora de publicar.",
          bullets: ["Reels e Stories no Instagram e no Facebook", "Vídeo em pé de até 3 minutos vira Short no YouTube", "Opções de privacidade do TikTok na própria tela"],
          visual: <FormatsVisual />,
        },
        {
          kicker: "Pré-visualização",
          title: "Veja como o post vai ficar antes de publicar",
          text: "A pré-visualização mostra a foto, a legenda e as hashtags do jeito que vão aparecer no feed. Dá para conferir no celular e no computador.",
          bullets: ["Confira cortes de imagem e legenda", "Ajuste antes, sem apagar e postar de novo"],
          visual: <PreviewVisual />,
        },
        {
          kicker: "Sem atalhos",
          title: "Facebook e Instagram publicados de forma independente",
          text: "Nada de “compartilhar no Instagram” a partir do Facebook. Cada rede recebe a própria publicação, no formato dela, e você acompanha uma por uma.",
          bullets: ["Ideal para contas com restrição da Meta, em que o Facebook e o Instagram não podem compartilhar posts entre si", "Legenda e formato próprios em cada rede"],
          visual: <IndependentVisual />,
        },
        {
          kicker: "Acompanhe tudo",
          title: "Saiba o que foi publicado e o que deu erro",
          text: "A lista de publicações mostra o andamento em cada rede, com o link do post publicado. Se algo falhar, você vê o motivo e tenta de novo com um clique.",
          bullets: ["Link direto para o post em cada rede", "Aviso quando uma conta precisa ser reconectada", "Botão “Tentar de novo” sem refazer o post"],
          visual: <StatusVisual />,
        },
      ]}
      steps={[
        { t: "Conecte suas redes", d: "Entre com a conta de cada rede. O Postador.site não guarda a sua senha." },
        { t: "Monte o post", d: "Envie a foto ou o vídeo, escreva a legenda (ou peça para a IA) e marque as redes." },
        { t: "Publique ou agende", d: "Publique na hora ou escolha o dia e o horário. O resto é com o Postador.site." },
      ]}
      faq={[
        { q: "Quais redes posso usar?", a: `Hoje o Postador.site publica no ${networksText(ORDER)}.` },
        { q: "Posso escrever uma legenda diferente para cada rede?", a: "Pode. A IA também adapta a legenda para cada rede com um clique, e você ajusta o que quiser." },
        { q: "Qual o tamanho máximo do arquivo?", a: "Depende do plano: o limite aparece na página de planos. Cada rede também tem os próprios limites de duração e formato, e o Postador.site avisa antes de enviar." },
      ]}
      closing="Poste em todas as redes ainda hoje."
    />
  );
}
