import { FeaturePage } from "@/components/site/features/FeaturePage";
import { AutoUpdateVisual, BestTimeVisual, InsightsHero, NetworksVisual, TopPostsVisual } from "@/components/site/features/visuals/insights";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Insights: métricas das suas redes sociais",
  description: "Acompanhe seguidores, visualizações, curtidas, comentários e engajamento do Facebook, Instagram, YouTube, Pinterest e Bluesky num painel só, e descubra o melhor horário para postar.",
  path: "/funcionalidades/insights",
});

export default function InsightsFeaturePage() {
  return (
    <FeaturePage
      slug="insights"
      eyebrow="Métricas e resultados"
      title={<>Saiba o que funciona <span className="text-brand-light">e poste mais disso.</span></>}
      lead="Seguidores, visualizações, curtidas, comentários e engajamento do Facebook, Instagram, YouTube, Pinterest e Bluesky, juntos num painel só. Sem planilha e sem abrir app por app."
      hero={<InsightsHero />}
      blocks={[
        {
          kicker: "Melhores posts",
          title: "Descubra quais posts deram mais certo",
          text: "O Postador.site ordena as suas publicações pelas interações. Você vê na hora qual foto, vídeo ou assunto o público mais gostou, e em qual rede.",
          bullets: ["Visualizações, curtidas e comentários de cada post", "Link direto para o post na rede"],
          visual: <TopPostsVisual />,
        },
        {
          kicker: "Melhor horário",
          title: "Poste na hora em que seu público está ligado",
          text: "Com base nos seus próprios posts, o Postador.site mostra o dia da semana e a faixa de horário com a maior média de interações. Use isso para escolher a hora do próximo agendamento.",
          bullets: ["Calculado com os seus dados, não com média de mercado", "Aparece a partir de 5 posts no período"],
          visual: <BestTimeVisual />,
        },
        {
          kicker: "Por rede",
          title: "Compare as redes lado a lado",
          text: "Veja quantos seguidores e interações cada rede trouxe no período. Quer olhar uma só? Filtre pela rede e todos os números e gráficos mudam junto.",
          bullets: ["Períodos de 7, 30 ou 90 dias", "Gráfico de seguidores dia a dia", "Cada empresa com os seus próprios números"],
          visual: <NetworksVisual />,
        },
        {
          kicker: "Automático",
          title: "Os números se atualizam sozinhos",
          text: "O Postador.site busca as métricas nas redes de tempos em tempos, sem você fazer nada. Precisa ver agora? Clique em “Atualizar agora”.",
          visual: <AutoUpdateVisual />,
        },
      ]}
      steps={[
        { t: "Conecte suas redes", d: "Os números começam a chegar algumas horas depois de conectar." },
        { t: "Publique pelo Postador.site", d: "Cada post publicado aqui passa a ter as próprias métricas." },
        { t: "Acompanhe e ajuste", d: "Veja o que funcionou e use o melhor horário nos próximos posts." },
      ]}
      faq={[
        { q: "Quais redes mostram métricas?", a: "Hoje: Facebook, Instagram, YouTube, Pinterest e Bluesky. Threads e TikTok chegam em breve, e as suas publicações nessas redes continuam saindo normalmente." },
        { q: "Os Insights mostram posts feitos fora do Postador.site?", a: "Os números da conta, como seguidores, valem para a conta toda. Já as métricas de cada post aparecem para o que foi publicado pelo Postador.site." },
        { q: "Os Insights estão em quais planos?", a: "Em todos os planos, inclusive no Grátis." },
        { q: "Preciso fazer alguma configuração?", a: "Não. Basta conectar as redes na tela Contas. O Postador.site coleta os números sozinho." },
      ]}
      closing="Descubra o que seu público mais gosta."
    />
  );
}
