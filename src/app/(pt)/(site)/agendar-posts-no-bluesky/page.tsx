import Link from "next/link";
import { PublishHero } from "@/components/site/features/visuals/publicar";
import { GuideList, GuidePage, GuideSection } from "@/components/site/GuidePage";
import { FREE_LIMITS, TIERS } from "@/lib/plans";
import { pageMetadata } from "@/lib/seo";
import { BLUESKY_MAX_CHARS } from "@/lib/social/limits";

export const metadata = pageMetadata({
  title: "Agendar posts no Bluesky em português",
  description: "Veja como agendar posts no Bluesky com foto ou vídeo pelo Postador.site: conecte com uma senha de app, escolha a hora e publique também nas outras redes.",
  path: "/agendar-posts-no-bluesky",
});

export default function BlueskyGuide() {
  return (
    <GuidePage
      path="/agendar-posts-no-bluesky"
      eyebrow="Agendador de posts para Bluesky"
      title={<>Agendar posts no Bluesky <span className="text-brand-light">junto com as outras redes.</span></>}
      lead="Envie a foto ou o vídeo, escreva o texto e escolha o dia e a hora. O Postador.site publica no Bluesky por você e, se quiser, leva o mesmo post para o Instagram, o Facebook, o TikTok e as outras redes."
      hero={<PublishHero platforms={["BLUESKY", "INSTAGRAM", "FACEBOOK", "TIKTOK"]} />}
      steps={{
        title: "Como agendar posts no Bluesky",
        items: [
          { t: "Crie uma senha de app", d: "No Bluesky, abra Configurações › Privacidade e segurança › Senhas de app e crie uma. Ela é diferente da sua senha principal e pode ser apagada quando você quiser." },
          { t: "Conecte no Postador.site", d: "Em Contas, escolha Bluesky e informe o seu usuário e a senha de app. Ela serve só para abrir a conexão e não fica guardada." },
          { t: "Escolha a hora", d: "Em Nova publicação, envie a foto ou o vídeo, marque o Bluesky, escreva o texto e agende. O post sai sozinho na hora marcada." },
        ],
      }}
      faq={[
        { q: "Dá para agendar posts no Bluesky de graça?", a: `Dá. O plano ${FREE_LIMITS.label} do Postador.site inclui o Bluesky, com até ${FREE_LIMITS.maxSocialAccounts} contas de redes e ${FREE_LIMITS.maxScheduledAtOnce} agendamentos ao mesmo tempo, sem prazo e sem cartão.` },
        { q: "Posso agendar um post só com texto?", a: "Ainda não. Cada post do Postador.site leva uma foto ou um vídeo." },
        { q: "Posso colocar mais de uma foto no mesmo post?", a: "Por enquanto, não. É uma foto ou um vídeo por post." },
        { q: "Preciso informar a minha senha do Bluesky?", a: "Não. Use uma senha de app, criada nas configurações do Bluesky. Você pode apagá-la a qualquer momento sem mudar a sua senha principal." },
        { q: "Funciona com domínio próprio como usuário?", a: "Funciona. Informe o seu usuário do jeito que ele aparece no Bluesky, inclusive se for um domínio seu." },
      ]}
      closing="Deixe a semana do seu Bluesky pronta hoje."
    >
      <GuideSection title="O que o Postador.site resolve no Bluesky" tone="gray">
        <GuideList items={[
          <>Conta os caracteres como a rede conta: são até <strong>{BLUESKY_MAX_CHARS}</strong>, e cada emoji vale um.</>,
          "Reduz sozinho as fotos grandes, porque o Bluesky recusa imagens com mais de 1 MB.",
          "Deixa os links e as hashtags do texto clicáveis.",
          "Permite um texto só para o Bluesky, mais curto que o do Instagram ou do Facebook.",
          <>Mostra curtidas, respostas e seguidores nos <Link href="/funcionalidades/insights">Insights</Link>, ao lado das outras redes.</>,
        ]} />
      </GuideSection>
      <GuideSection title="Um post para o Bluesky e para o resto das redes">
        <p>Quem cuida de um negócio dificilmente publica em uma rede só. No Postador.site, você marca o Bluesky e as outras redes na mesma tela, e cada uma recebe o próprio post, de forma independente.</p>
        <p>Se uma rede falhar, as outras saem normalmente. O painel mostra o motivo do erro e o botão para tentar de novo. No <Link href="/funcionalidades/calendario">calendário</Link>, você vê a semana inteira e arrasta um post para mudar o dia.</p>
        <p>No plano {TIERS.PRO_AI.label}, também dá para <Link href="/funcionalidades/mcp">agendar no Bluesky pelo ChatGPT ou pelo Claude</Link>, só conversando.</p>
      </GuideSection>
    </GuidePage>
  );
}
