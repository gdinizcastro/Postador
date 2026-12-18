import type { Metadata } from "next";
import { FeaturePage } from "@/components/site/features/FeaturePage";
import { CalendarHero, DayDetailVisual, DragVisual, NewFromDayVisual, WeekVisual } from "@/components/site/features/visuals/calendario";

export const metadata: Metadata = {
  title: "Calendário de posts para redes sociais",
  description: "Veja todos os posts agendados no calendário do mês ou da semana, arraste para mudar o dia e acompanhe o que foi publicado em cada rede social.",
  alternates: { canonical: "/funcionalidades/calendario" },
};

export default function CalendarioPage() {
  return (
    <FeaturePage
      slug="calendario"
      eyebrow="Calendário de conteúdo"
      title={<>Seu mês de posts <span className="text-brand-light">em uma tela só.</span></>}
      lead="Veja o que já saiu, o que está agendado e o que precisa de atenção. Mudou de ideia? Arraste o post para outro dia e pronto."
      hero={<CalendarHero />}
      blocks={[
        {
          kicker: "Mês e semana",
          title: "Do mês inteiro ao detalhe de cada dia",
          text: "Use a visão do mês para planejar e a da semana para ver os horários. As cores mostram na hora o que foi publicado, o que está agendado e o que deu erro.",
          bullets: ["Visão do mês e da semana", "Ícone da rede em cada post", "Filtre pela empresa que quiser"],
          visual: <WeekVisual />,
        },
        {
          kicker: "Arraste e solte",
          title: "Reagende sem abrir o post",
          text: "Pegue o post e solte em outro dia. O horário continua o mesmo e todas as redes daquele post mudam juntas.",
          visual: <DragVisual />,
        },
        {
          kicker: "Tudo sob controle",
          title: "Erros aparecem no calendário, com a solução",
          text: "Se uma rede recusar o post, o dia fica marcado. Você vê o motivo e tenta de novo, sem precisar montar tudo outra vez.",
          bullets: ["Motivo do erro em português", "“Tentar de novo” com um clique"],
          visual: <DayDetailVisual />,
        },
        {
          kicker: "Atalho",
          title: "Clique no dia e comece um post novo",
          text: "Viu um dia vazio? Clique no “+” e a nova publicação já abre com aquela data preenchida.",
          visual: <NewFromDayVisual />,
        },
      ]}
      steps={[
        { t: "Agende seus posts", d: "Monte os posts da semana ou do mês de uma vez." },
        { t: "Confira no calendário", d: "Veja como ficou a distribuição e preencha os dias vazios." },
        { t: "Ajuste arrastando", d: "Mudou o planejamento? Arraste para outro dia." },
      ]}
      faq={[
        { q: "O calendário mostra posts feitos fora do Postador?", a: "Não. As redes só deixam listar o que foi agendado pelo próprio Postador, então o calendário mostra os posts feitos aqui." },
        { q: "Posso ver o calendário de todas as empresas?", a: "Sim. Você escolhe a empresa no menu e o calendário mostra os posts dela." },
        { q: "Dá para reagendar um post que já foi publicado?", a: "Não: o que já saiu fica no dia em que foi publicado. Só posts ainda agendados podem ser arrastados." },
      ]}
      closing="Organize o próximo mês de posts em minutos."
    />
  );
}
