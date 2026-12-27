import { FeaturePage } from "@/components/site/features/FeaturePage";
import { CanvaHero, CanvaSecurityVisual, FormatsVisual, ReturnVisual } from "@/components/site/features/visuals/canva";
import { CANVA_LAUNCHED, CANVA_SOON_PT } from "@/lib/canva-shared";
import { TIERS } from "@/lib/plans";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Editar no Canva: a arte volta pronta para o post",
  description: "Abra a foto do post no Canva, crie a arte e volte para o Postador.site com a imagem pronta, a legenda e as redes já escolhidas. Sem baixar e enviar arquivo.",
  path: "/funcionalidades/canva",
});

export default function CanvaPage() {
  const { PRO_AI, AGENCY } = TIERS;
  return (
    <FeaturePage
      slug="canva"
      eyebrow="Integração com o Canva"
      title={<>Crie no Canva. <span className="text-brand-light">A arte volta sozinha para o post.</span></>}
      lead="Clique em Editar no Canva, deixe a foto do jeito que quiser e volte. A imagem pronta entra no post, com a legenda e as redes que você já tinha escolhido. Nada de baixar e enviar arquivo."
      badge={`Disponível no ${PRO_AI.label} e no ${AGENCY.label}${CANVA_SOON_PT}`}
      hero={<CanvaHero />}
      blocks={[
        {
          kicker: "Sem baixar e enviar",
          title: "Do Canva direto para o agendamento",
          text: "A foto do post abre no Canva do tamanho certo. Quando você termina e clica para voltar, o Postador.site busca a arte, coloca no post e deixa tudo pronto para agendar.",
          bullets: ["A legenda, a empresa e as redes continuam no post", "Imagem em JPEG, aceita até pelo Instagram", "Editar de novo reabre o mesmo design, com as camadas"],
          visual: <ReturnVisual />,
        },
        {
          kicker: "Do zero",
          title: "Ou comece uma arte nova no formato certo",
          text: "Sem foto ainda? Escolha o formato e crie no Canva. Feed, quadrado, Story e Reels ou horizontal, já na medida de cada rede.",
          visual: <FormatsVisual />,
        },
        {
          kicker: "Seguro",
          title: "Você autoriza uma vez e desconecta quando quiser",
          text: "Na primeira vez, o Canva pede a sua permissão. A conexão fica guardada de forma criptografada e pode ser desfeita em Meus dados a qualquer momento.",
          bullets: ["Login pela tela oficial do Canva", "Cada pessoa da equipe usa a própria conta do Canva"],
          visual: <CanvaSecurityVisual />,
        },
      ]}
      steps={[
        { t: "Escolha a foto do post", d: "Em Nova publicação, envie a foto ou comece sem foto, escolhendo o formato." },
        { t: "Clique em Editar no Canva", d: "A foto abre no Canva. Na primeira vez, autorize o Postador.site." },
        { t: "Volte e agende", d: "Ao voltar, a arte pronta já está no post. É só conferir e agendar." },
      ]}
      faq={[
        { q: "Preciso ter Canva pago?", a: "Não. Funciona com a conta grátis do Canva. Os elementos e modelos pagos do Canva continuam valendo só para quem tem o Canva Pro." },
        { q: "Funciona com vídeo?", a: "Por enquanto, só com fotos e artes. Para vídeo, envie o arquivo direto no Postador.site." },
        { q: "Em quais planos está disponível?", a: `No ${PRO_AI.label} e no ${AGENCY.label}, inclusive durante o teste grátis deles.${CANVA_LAUNCHED ? "" : " A liberação para todos os clientes sai assim que o Canva concluir a revisão do nosso app."}` },
      ]}
      closing="Faça a arte no Canva e deixe o Postador.site publicar."
    />
  );
}
