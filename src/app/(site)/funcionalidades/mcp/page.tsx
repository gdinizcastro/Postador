import { YOUTUBE_AI_NOTE } from "@/lib/legal";
import type { Metadata } from "next";
import { FeaturePage } from "@/components/site/features/FeaturePage";
import { CompatVisual, McpHero, SecurityVisual, ToolsVisual } from "@/components/site/features/visuals/mcp";
import { TIERS } from "@/lib/plans";

export const metadata: Metadata = {
  title: "MCP: agende posts pelo ChatGPT e pelo Claude",
  description: "Conecte o Postador ao ChatGPT, ao Claude, ao n8n ou ao Cursor com o servidor MCP e agende posts nas redes sociais só conversando com a IA.",
  alternates: { canonical: "/funcionalidades/mcp" },
};

export default function McpPage() {
  return (
    <FeaturePage
      slug="mcp"
      eyebrow="Servidor MCP do Postador"
      title={<>Peça para a IA. <span className="text-brand-light">Ela agenda no Postador.</span></>}
      lead="Conecte o Postador ao seu assistente de IA e agende posts só conversando: “publica o vídeo da promoção sexta às 18h no Instagram e no TikTok”. (O YouTube fica de fora do MCP.)"
      badge={`Disponível no plano ${TIERS.PRO_AI.label}`}
      hero={<McpHero />}
      blocks={[
        {
          kicker: "Compatível",
          title: "Funciona com os assistentes que você já usa",
          text: "MCP é o padrão aberto que liga assistentes de IA a outros serviços. O Postador tem o próprio servidor MCP, pronto para o ChatGPT, o Claude, o n8n, o Cursor e outros apps compatíveis.",
          bullets: ["Conexão em poucos cliques, sem programar", "Automação com n8n e scripts usando um token pessoal"],
          visual: <CompatVisual />,
        },
        {
          kicker: "O que ela faz",
          title: "A IA cuida do trabalho repetitivo",
          text: "O assistente vê as suas empresas e redes, envia a mídia, escreve a legenda e agenda. Também confere o que foi publicado e tenta de novo o que deu erro.",
          visual: <ToolsVisual />,
        },
        {
          kicker: "Seguro",
          title: "Só entra com a sua permissão",
          text: "Na primeira vez, você autoriza o acesso numa tela do Postador. A IA respeita os limites do seu plano e você pode cancelar o acesso ou apagar um token quando quiser.",
          bullets: ["Autorização pela sua conta do Postador", "Tokens pessoais que podem ser apagados a qualquer hora", "Nenhuma senha das redes passa pela IA"],
          visual: <SecurityVisual />,
        },
      ]}
      steps={[
        { t: "Abra “Conectar IA” no painel", d: "Lá está o endereço do servidor MCP do Postador e o passo a passo para cada assistente." },
        { t: "Adicione no seu assistente", d: "No ChatGPT ou no Claude, adicione o Postador como conector e autorize o acesso." },
        { t: "Converse", d: "Peça para agendar, editar ou conferir publicações. A IA faz por você." },
      ]}
      faq={[
        { q: "O que é MCP?", a: "Model Context Protocol, um padrão aberto que permite que assistentes de IA usem outros serviços com a sua autorização. É assim que a IA consegue agendar posts no Postador." },
        { q: "Preciso saber programar?", a: "Não. No ChatGPT e no Claude basta adicionar o conector e autorizar. O token pessoal é só para quem quer automatizar com n8n ou scripts." },
        { q: "O MCP funciona com o YouTube?", a: YOUTUBE_AI_NOTE },
        { q: "Como funciona com o TikTok?", a: "A IA prepara o post e entrega um link. Você abre, vê a prévia, escolhe quem pode ver e confirma. É uma exigência do TikTok; as outras redes saem sozinhas na hora marcada." },
        { q: "Em quais planos o MCP está disponível?", a: `No ${TIERS.PRO_AI.label}, inclusive durante o teste grátis dele.` },
      ]}
      closing="Deixe a IA agendar a sua semana de posts."
    />
  );
}
