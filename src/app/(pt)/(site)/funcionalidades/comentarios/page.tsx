import { FeaturePage } from "@/components/site/features/FeaturePage";
import { CommentNetworksVisual, CommentsHero, FirstCommentVisual, ModerateVisual, RetryCommentVisual } from "@/components/site/features/visuals/comentarios";
import { COMMENTS_LAUNCHED } from "@/lib/comments/shared";
import { pageMetadata } from "@/lib/seo";

const SOON = COMMENTS_LAUNCHED ? "" : " (em breve)";

export const metadata = pageMetadata({
  title: `Comentários: primeiro comentário automático e respostas num lugar só${SOON}`,
  description: `Deixe o primeiro comentário pronto junto com o post e responda, oculte ou exclua comentários do Facebook, Instagram, Threads, YouTube e Bluesky numa tela só${SOON}.`,
  path: "/funcionalidades/comentarios",
});

export default function ComentariosFeaturePage() {
  return (
    <FeaturePage
      slug="comentarios"
      eyebrow="Gestão de comentários"
      title={<>Comente primeiro. <span className="text-brand-light">Responda todo mundo num lugar só.</span></>}
      lead="Escreva o primeiro comentário junto com o post e o Postador.site publica os dois. Depois, leia e responda os comentários das suas redes na mesma tela, sem abrir app por app."
      badge={COMMENTS_LAUNCHED ? undefined : "Ainda não disponível: será liberado rede por rede, conforme a aprovação de cada uma"}
      hero={<CommentsHero />}
      blocks={[
        {
          kicker: "Primeiro comentário",
          title: "O primeiro comentário sai junto com o post",
          text: "Na nova publicação, preencha o campo “Primeiro comentário”. Assim que o post vai ao ar, o Postador.site comenta nele com a sua própria conta. A legenda fica limpa, e as hashtags, o link ou a chamada vão para o comentário.",
          bullets: ["Bom para hashtags, links, cupons e perguntas ao público", "Funciona em posts na hora e agendados", "Dá para mudar o texto enquanto o post estiver agendado"],
          visual: <FirstCommentVisual />,
        },
        {
          kicker: "Sem preocupação",
          title: "Se a rede falhar, o Postador.site tenta de novo",
          text: "O post e o comentário são enviados separados. Se a rede recusar o comentário, o seu post continua no ar e o Postador.site faz até 4 novas tentativas sozinho, em pouco mais de uma hora.",
          bullets: ["O andamento aparece na lista de publicações", "Se ainda assim não der, você vê o motivo e o botão “Tentar comentar de novo”"],
          visual: <RetryCommentVisual />,
        },
        {
          kicker: "Tudo na mesma tela",
          title: "Responda, oculte ou exclua sem trocar de app",
          text: "A tela Comentários reúne o que o público escreveu nos posts publicados pelo Postador.site. Responda dúvidas, agradeça elogios e tire propaganda do caminho.",
          bullets: ["Filtre por rede ou veja só os que estão sem resposta", "Abra os comentários de um post específico", "A resposta sai com o nome da sua conta, direto na rede"],
          visual: <ModerateVisual />,
        },
        {
          kicker: "Por rede",
          title: "O que dá para fazer em cada rede",
          text: "Usamos as ferramentas oficiais de cada rede, e cada uma tem as próprias regras. O TikTok e o Pinterest não oferecem essa opção para aplicativos como o Postador.site, por isso ficam de fora.",
          visual: <CommentNetworksVisual />,
        },
      ]}
      steps={[
        { t: "Escreva o post e o comentário", d: "Em Nova publicação, preencha a legenda e o campo “Primeiro comentário”." },
        { t: "Publique ou agende", d: "O post vai ao ar e o comentário entra logo em seguida, com a sua conta." },
        { t: "Responda o público", d: "Abra a tela Comentários, veja quem está sem resposta e responda ali mesmo." },
      ]}
      faq={[
        ...(COMMENTS_LAUNCHED ? [] : [{ q: "Quando vai estar disponível?", a: "Ainda não temos uma data. As redes sociais precisam autorizar o Postador.site a ler e escrever comentários, e o prazo é delas. Vamos liberar cada rede assim que for autorizada." }]),
        { q: "Preciso conectar minhas contas de novo?", a: "Sim, uma vez, no Facebook, no Instagram, no Threads e no YouTube, porque a permissão para comentários é nova. No Bluesky não precisa. Quem não quiser usar os comentários continua publicando normalmente." },
        { q: "O primeiro comentário funciona em Stories?", a: "Não. Os Stories não têm comentários públicos. Ele vale para fotos, vídeos, Reels e Shorts." },
        { q: "Aparecem comentários de posts feitos fora do Postador.site?", a: "Não. A tela mostra os comentários dos posts publicados pelo Postador.site." },
        { q: "O Postador.site responde sozinho aos comentários?", a: "Não. Só o primeiro comentário é automático, com o texto que você escreveu. As respostas são sempre suas." },
        { q: "Vocês guardam os comentários do meu público?", a: "Não. Eles são lidos direto da rede quando você abre a tela e não ficam salvos no Postador.site." },
      ]}
      closing={COMMENTS_LAUNCHED ? "Publique, comente e responda num lugar só." : "Comece a publicar hoje. Os comentários chegam em breve."}
    />
  );
}
