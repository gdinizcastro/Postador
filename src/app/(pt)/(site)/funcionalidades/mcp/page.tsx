import { YOUTUBE_AI_NOTE } from "@/lib/legal";
import { FeaturePage } from "@/components/site/features/FeaturePage";
import { CompatVisual, McpHero, SecurityVisual, ToolsVisual } from "@/components/site/features/visuals/mcp";
import { WeekVisual } from "@/components/site/features/visuals/calendario";
import { TIERS } from "@/lib/plans";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Agendar posts pelo ChatGPT e pelo Claude (MCP)",
  description: "Conecte o Postador.site ao ChatGPT, ao Claude, ao n8n ou ao Cursor com o servidor MCP e agende posts só conversando. Veja o passo a passo e exemplos de pedidos.",
  path: "/funcionalidades/mcp",
});

export default function McpPage() {
  return (
    <FeaturePage
      slug="mcp"
      eyebrow="Servidor MCP do Postador.site"
      title={<>Agendar posts pelo ChatGPT e pelo Claude, <span className="text-brand-light">só conversando.</span></>}
      lead="Conecte o Postador.site ao seu assistente de IA e agende posts só conversando: “publica o vídeo da promoção sexta às 18h no Instagram e no TikTok”. (O YouTube fica de fora do MCP.)"
      badge={`Disponível no plano ${TIERS.PRO_AI.label}`}
      hero={<McpHero />}
      blocks={[
        {
          kicker: "Compatível",
          title: "Funciona com os assistentes que você já usa",
          text: "MCP é o padrão aberto que liga assistentes de IA a outros serviços. O Postador.site tem o próprio servidor MCP, pronto para o ChatGPT, o Claude, o n8n, o Cursor e outros apps compatíveis.",
          bullets: ["Conexão em poucos cliques, sem programar", "Automação com n8n e scripts usando um token pessoal"],
          visual: <CompatVisual />,
        },
        {
          kicker: "Exemplos",
          title: "O que você pode pedir",
          text: "Escreva como falaria com alguém da equipe. A IA pergunta o que faltar e agenda no Postador.site.",
          bullets: [
            "“Agende esta foto no Instagram e no Bluesky da padaria amanhã às 18h, com uma legenda curta.”",
            "“O que está agendado para esta semana? Passe o post de quinta para sexta.”",
            "“Algum post deu erro? Tente de novo os que falharam.”",
            "“Guarde três ideias de posts de Páscoa no mural da loja.”",
          ],
          visual: <WeekVisual />,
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
          text: "Na primeira vez, você autoriza o acesso numa tela do Postador.site. A IA respeita os limites do seu plano e você pode cancelar o acesso ou apagar um token quando quiser.",
          bullets: ["Autorização pela sua conta do Postador.site", "Tokens pessoais que podem ser apagados a qualquer hora", "Nenhuma senha das redes passa pela IA"],
          visual: <SecurityVisual />,
        },
      ]}
      steps={[
        { t: "Abra “IA e API” no painel", d: "Lá está o endereço do servidor MCP do Postador.site e o passo a passo para cada assistente." },
        { t: "Adicione no seu assistente", d: "Adicione o Postador.site como conector, cole o endereço, entre com a sua conta e clique em Permitir." },
        { t: "Converse", d: "Peça para agendar, editar ou conferir publicações. A IA faz por você." },
      ]}
      faq={[
        { q: "O que é MCP?", a: "Model Context Protocol, um padrão aberto que permite que assistentes de IA usem outros serviços com a sua autorização. É assim que a IA consegue agendar posts no Postador.site." },
        { q: "Como conecto o Claude ao Postador.site?", a: "No Claude, abra Configurações › Conectores › Adicionar conector personalizado, cole https://postador.site/mcp e clique em Conectar. Entre com a sua conta do Postador.site e clique em Permitir." },
        { q: "Como conecto o ChatGPT ao Postador.site?", a: "No ChatGPT, abra Configurações › Aplicativos e conectores › Criar (no modo desenvolvedor), cole https://postador.site/mcp, escolha a autenticação OAuth e clique em Conectar. Depois, clique em Permitir na tela do Postador.site." },
        { q: "Preciso saber programar?", a: "Não. No ChatGPT e no Claude basta adicionar o conector e autorizar. O token pessoal é só para quem quer automatizar com n8n ou scripts." },
        { q: "O MCP funciona com o YouTube?", a: YOUTUBE_AI_NOTE },
        { q: "Como funciona com o TikTok?", a: "A IA prepara o post e entrega um link. Você abre, vê a prévia, escolhe quem pode ver e confirma. É uma exigência do TikTok; as outras redes saem sozinhas na hora marcada." },
        { q: "Em quais planos o MCP está disponível?", a: `No ${TIERS.PRO_AI.label}, inclusive durante o teste grátis dele.` },
      ]}
      closing="Deixe a IA agendar a sua semana de posts."
    />
  );
}
