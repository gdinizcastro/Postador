import Link from "next/link";
import { PublishHero } from "@/components/site/features/visuals/publicar";
import { GuideList, GuidePage, GuideSection } from "@/components/site/GuidePage";
import { API_PENDING_REVIEW } from "@/lib/api/shared";
import { FREE_LIMITS, TIERS } from "@/lib/plans";
import { pageMetadata } from "@/lib/seo";
import { THREADS_MAX_CHARS } from "@/lib/social/limits";

// Enquanto a Meta não aprova o app, a página avisa que a conexão pode não funcionar. O aviso some junto com os outros.
const pending = API_PENDING_REVIEW.includes("THREADS");

export const metadata = pageMetadata({
  title: "Agendar posts no Threads com foto ou vídeo",
  description: "Veja como agendar posts no Threads com foto ou vídeo pelo Postador.site: conecte o perfil, escreva até 500 caracteres e publique junto com as outras redes.",
  path: "/agendar-posts-no-threads",
});

export default function ThreadsGuide() {
  return (
    <GuidePage
      path="/agendar-posts-no-threads"
      eyebrow="Agendador de posts para Threads"
      title={<>Agendar posts no Threads <span className="text-brand-light">sem abrir o aplicativo.</span></>}
      lead="Envie a foto ou o vídeo, escreva o texto e escolha a hora. O Postador.site publica no Threads por você, e o mesmo envio pode sair no Instagram, no Facebook, no Bluesky e nas outras redes."
      hero={<PublishHero platforms={["THREADS", "INSTAGRAM", "FACEBOOK", "BLUESKY"]} />}
      steps={{
        title: "Como agendar posts no Threads",
        items: [
          { t: "Conecte o seu perfil", d: "Em Contas, escolha Threads e entre pela página oficial da rede. O Postador.site não vê nem guarda a sua senha." },
          { t: "Monte o post", d: `Em Nova publicação, envie uma foto ou um vídeo, marque o Threads e escreva até ${THREADS_MAX_CHARS} caracteres.` },
          { t: "Escolha a hora", d: "Defina o dia e o horário e agende. O post sai sozinho, e o link dele aparece no painel depois de publicado." },
        ],
      }}
      faq={[
        ...(pending ? [{ q: "Já consigo conectar o meu Threads?", a: "Talvez ainda não. O Threads é da Meta, que precisa aprovar o nosso app. Até a aprovação, pode não ser possível conectar ou publicar nessa rede." }] : []),
        { q: "Quantos caracteres posso usar?", a: `Até ${THREADS_MAX_CHARS} por post. O Postador.site mostra o limite enquanto você escreve.` },
        { q: "O post do Threads sai igual ao do Instagram?", a: "Só se você quiser. A foto ou o vídeo é o mesmo, mas cada rede pode ter o próprio texto." },
        { q: "Posso agendar um post só com texto?", a: "Ainda não. Cada post do Postador.site leva uma foto ou um vídeo." },
        { q: "O plano Grátis inclui o Threads?", a: `Inclui, dentro dos limites do plano: até ${FREE_LIMITS.maxSocialAccounts} contas de redes e ${FREE_LIMITS.maxScheduledAtOnce} agendamentos ao mesmo tempo.` },
      ]}
      closing="Agende o Threads junto com as suas outras redes."
    >
      {pending && (
        <section className="bg-white">
          <p className="mx-auto mb-4 max-w-4xl rounded-2xl bg-amber-50 px-6 py-5 leading-relaxed text-amber-900">
            <strong>Aviso:</strong> a Meta, dona do Threads, ainda precisa aprovar o nosso app. Até a aprovação, pode não ser possível conectar ou publicar no Threads.
          </p>
        </section>
      )}
      <GuideSection title="Por que agendar o Threads pelo Postador.site" tone="gray">
        <GuideList items={[
          "Um envio só para o Threads e as outras redes, sem repetir o trabalho em cada aplicativo.",
          "Um texto próprio para o Threads, sem as hashtags que você usa no Instagram.",
          <>Todos os posts da semana no <Link href="/funcionalidades/calendario">calendário</Link>, com arrastar para mudar o dia.</>,
          "Se o Threads recusar o post, o painel mostra o motivo e o botão para tentar de novo. As outras redes saem normalmente.",
          <>Cada <Link href="/funcionalidades/empresas">empresa</Link> com o próprio perfil, sem trocar de login.</>,
        ]} />
      </GuideSection>
      <GuideSection title="Ideias para manter o Threads ativo">
        <p>Separe meia hora por semana e deixe alguns posts prontos: uma foto dos bastidores, uma pergunta para o público, uma dica curta e o produto da semana já são quatro dias.</p>
        <p>Guarde as ideias no <Link href="/funcionalidades/post-its">mural de post-its</Link> e, quando sentar para agendar, elas já estarão lá. Se travar no texto, a <Link href="/funcionalidades/inteligencia-artificial">IA sugere a legenda</Link> nos planos pagos, a partir do {TIERS.PRO.label}.</p>
        <p>As métricas do Threads ainda não aparecem nos Insights do Postador.site. As publicações saem normalmente.</p>
      </GuideSection>
    </GuidePage>
  );
}
