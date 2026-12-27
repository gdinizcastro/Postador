import { FeaturePage } from "@/components/site/features/FeaturePage";
import { ApiHero, ApiNetworksVisual, KeysVisual, UseCasesVisual } from "@/components/site/features/visuals/api";
import { API_LAUNCHED, API_PENDING_REVIEW, API_PLATFORMS } from "@/lib/api/shared";
import { ACTIVE_PLATFORMS, networksText } from "@/lib/features";
import { AGENCY_ENABLED, FREE_LIMITS, TIERS } from "@/lib/plans";
import { pageMetadata } from "@/lib/seo";

const SOON = API_LAUNCHED ? "" : " (em breve)";
const inApi = ACTIVE_PLATFORMS.filter((p) => API_PLATFORMS.includes(p));
const pending = inApi.filter((p) => API_PENDING_REVIEW.includes(p));
const PENDING_NOTE = pending.length ? ` ${networksText(pending)} ainda precisam aprovar o nosso app: até a aprovação, pode não ser possível conectar ou publicar nessas redes.` : "";
const panelOnly = ACTIVE_PLATFORMS.filter((p) => !API_PLATFORMS.includes(p));
const n = (v: number) => v.toLocaleString("pt-BR");
const quotas = [FREE_LIMITS, TIERS.PRO, TIERS.PRO_AI, ...(AGENCY_ENABLED ? [TIERS.AGENCY] : [])].map((p) => `${n(p.apiPostsPerMonth)} no ${p.label}`).join(", ").replace(/, ([^,]*)$/, " e $1");

export const metadata = pageMetadata({
  title: `API: publique nas redes a partir do seu sistema${SOON}`,
  description: `Ligue sua loja virtual, site, planilha ou n8n ao Postador.site e agende posts nas suas redes sociais automaticamente${SOON}.`,
  path: "/funcionalidades/api",
});

export default function ApiFeaturePage() {
  return (
    <FeaturePage
      slug="api"
      eyebrow="API do Postador.site"
      title={<>Seu sistema avisa. <span className="text-brand-light">O Postador.site publica.</span></>}
      lead="Ligue sua loja, seu site ou sua planilha ao Postador.site e deixe os posts saírem sozinhos nas suas redes, sem precisar criar um aplicativo em cada uma delas."
      badge={API_LAUNCHED ? "Incluída em todos os planos, até no Grátis" : "Ainda não disponível: vai chegar em todos os planos, sem custo extra"}
      hero={<ApiHero />}
      blocks={[
        {
          kicker: "Automação",
          title: "O que já acontece no seu negócio vira post",
          text: "Cadastrou um produto, publicou um artigo ou preencheu uma linha na planilha? O seu sistema manda a foto, a legenda e o horário, e o Postador.site cuida do resto.",
          bullets: ["Publique na hora ou agende", "Legenda diferente para cada conta", "Tudo aparece no painel e no calendário, junto com os outros posts"],
          visual: <UseCasesVisual />,
        },
        {
          kicker: "Seguro",
          title: "Uma chave para cada sistema",
          text: "Você cria as chaves no painel e escolhe o que cada uma pode fazer. Se uma vazar, apague só ela e o resto continua funcionando.",
          bullets: ["Limite a chave a uma empresa ou só à leitura", "Repetir um pedido por engano não publica duas vezes", "Suas senhas das redes nunca passam pela API"],
          visual: <KeysVisual />,
        },
        {
          kicker: "Por rede",
          title: "Em quais redes funciona",
          text: `Cada rede tem as próprias regras para automação. No TikTok, você vê o post e confirma no painel antes de ele sair. Onde a rede não permite publicar por uma API como a nossa, você continua publicando pelo painel.${PENDING_NOTE}`,
          visual: <ApiNetworksVisual inApi={inApi} pending={pending} panelOnly={panelOnly} />,
        },
      ]}
      steps={[
        { t: "Crie uma chave", d: "No painel, escolha as empresas que ela acessa e copie a chave." },
        { t: "Ligue o seu sistema", d: "Use a chave no seu site, na sua loja ou no n8n para enviar a foto ou o vídeo e a legenda." },
        { t: "Acompanhe", d: "Veja no painel o que foi publicado, o que está agendado e o que deu erro." },
      ]}
      faq={[
        ...(API_LAUNCHED ? [] : [{ q: "Quando vai estar disponível?", a: "Ainda não temos uma data. A API está em desenvolvimento e será aberta depois das aprovações que faltam nas redes." }]),
        { q: "Quanto custa?", a: `A API está incluída em todos os planos, sem custo extra, com um limite de posts por mês: ${quotas}. Um post enviado para várias redes conta uma vez.` },
        { q: "Em quais redes funciona?", a: `${networksText(inApi)}. ${networksText(panelOnly)} continuam disponíveis só pelo painel. No TikTok, cada post precisa da sua confirmação no painel, como a rede exige.${PENDING_NOTE}` },
        { q: "Preciso saber programar?", a: "Para ligar um sistema próprio, sim, ou conte com quem cuida do seu site: a documentação com todas as chamadas está em postador.site/documentacao. Com ferramentas como o n8n, dá para montar o fluxo sem escrever um programa." },
        { q: "Qual é a diferença para o MCP?", a: "No MCP, você conversa com o ChatGPT ou o Claude e a IA agenda para você. Na API, é o seu sistema que envia os posts sozinho, sem conversa." },
        { q: "Posso usar para publicar nas contas dos clientes do meu sistema?", a: "Não. A API é para automatizar as contas das suas próprias empresas no Postador.site, ou as que você administra. A revenda do acesso não é permitida." },
      ]}
      closing={API_LAUNCHED ? "Ligue o seu sistema e deixe os posts saírem sozinhos." : "Comece a publicar hoje. A API chega em breve."}
    />
  );
}
