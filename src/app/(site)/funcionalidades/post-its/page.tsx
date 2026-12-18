import type { Metadata } from "next";
import { FeaturePage } from "@/components/site/features/FeaturePage";
import { IDEA_MAX_CHARS, IDEAS_PER_COMPANY } from "@/lib/ideas-shared";
import { ColorsVisual, IdeaFromChatVisual, PerCompanyVisual, PostitsHero, ReorderVisual } from "@/components/site/features/visuals/postits";

export const metadata: Metadata = {
  title: "Mural de ideias de posts com post-its",
  description: "Anote ideias de posts em post-its coloridos, organize por prioridade e mantenha um mural separado para cada empresa. Nunca mais fique sem assunto.",
  alternates: { canonical: "/funcionalidades/post-its" },
};

export default function PostitsPage() {
  return (
    <FeaturePage
      slug="post-its"
      eyebrow="Mural de ideias"
      title={<>Teve uma ideia de post? <span className="text-brand-light">Cole no mural.</span></>}
      lead="Um mural de post-its para cada empresa. Anote a ideia na hora que ela aparece e transforme em post quando for a hora."
      hero={<PostitsHero />}
      blocks={[
        {
          kicker: "Cores",
          title: "Uma cor para cada tipo de ideia",
          text: "Amarelo, rosa, azul ou verde: use as cores para separar promoções, dicas, bastidores ou o que fizer sentido para você.",
          visual: <ColorsVisual />,
        },
        {
          kicker: "Prioridade",
          title: "Arraste para pôr em ordem",
          text: "A ideia mais importante sobe para o topo. Arraste o post-it ou use as setas para cima e para baixo. Editou? É só clicar no texto.",
          bullets: ["Arraste e solte ou use as setas", "Edite o texto a qualquer hora", "Apague o que já virou post"],
          visual: <ReorderVisual />,
        },
        {
          kicker: "Por empresa",
          title: "Cada marca com o seu mural",
          text: "Troque de empresa no menu e o mural muda junto. As ideias da padaria não se misturam com as do pet shop.",
          visual: <PerCompanyVisual />,
        },
        {
          kicker: "Com IA",
          title: "Guarde ideias conversando com a IA",
          text: "Com o MCP, você pede ao ChatGPT ou ao Claude para guardar uma ideia e ela aparece no mural da empresa certa.",
          visual: <IdeaFromChatVisual />,
        },
      ]}
      faq={[
        { q: "Os post-its são publicados nas redes?", a: "Não. O mural é só seu, para anotar e organizar ideias. Você cria o post quando quiser." },
        { q: "Tem limite de post-its?", a: `Cada empresa pode ter até ${IDEAS_PER_COMPANY} ideias no mural, com até ${IDEA_MAX_CHARS} caracteres cada, em qualquer plano.` },
        { q: "Posso usar no celular?", a: "Pode. O painel do Postador funciona no navegador do celular." },
      ]}
      closing="Nunca mais fique sem ideia do que postar."
    />
  );
}
