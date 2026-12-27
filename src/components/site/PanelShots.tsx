import Image from "next/image";
import Link from "next/link";
import calendario from "@/assets/painel/calendario.png";
import insights from "@/assets/painel/insights.png";
import novaPublicacao from "@/assets/painel/nova-publicacao.png";

// Telas reais do painel, com uma empresa de exemplo. Ao mudar o painel, tire as fotos de novo.
const SHOTS = [
  { src: calendario, t: "Calendário", d: "Todos os posts agendados no mês, em todas as redes. Arraste para mudar o dia.", href: "/funcionalidades/calendario", alt: "Calendário do Postador.site com os posts agendados do mês em várias redes sociais" },
  { src: novaPublicacao, t: "Nova publicação", d: "Escolha as redes, envie a mídia e veja como o post vai ficar.", href: "/funcionalidades/publicar", alt: "Tela de nova publicação do Postador.site com as redes marcadas, a legenda e a pré-visualização" },
  { src: insights, t: "Insights", d: "Seguidores, interações e o melhor horário para postar.", href: "/funcionalidades/insights", alt: "Tela de Insights do Postador.site com seguidores e interações de cada rede" },
];

export function PanelShots() {
  const [main, ...rest] = SHOTS;
  const shot = (s: (typeof SHOTS)[number], sizes: string) => (
    <figure key={s.t} className="flex flex-col">
      <Image src={s.src} alt={s.alt} sizes={sizes} placeholder="blur" className="h-auto w-full rounded-2xl border border-black/10 shadow-[0_24px_60px_rgba(14,17,22,.12)]" />
      <figcaption className="mt-4 leading-relaxed text-black/70"><Link href={s.href} className="font-extrabold text-brand hover:underline">{s.t}</Link>: {s.d}</figcaption>
    </figure>
  );
  return (
    <section id="painel" className="scroll-mt-6 bg-white">
      <div className="mx-auto max-w-6xl px-6 py-24">
        <h2 className="text-center text-4xl font-black tracking-tight md:text-5xl">Veja o painel por dentro</h2>
        <p className="mx-auto mt-4 max-w-2xl text-center text-lg text-black/65">Estas são as telas que você vai usar, aqui com uma empresa de exemplo.</p>
        <div className="mt-12">{shot(main, "(min-width: 1152px) 1104px, 92vw")}</div>
        <div className="mt-12 grid gap-10 md:grid-cols-2">{rest.map((s) => shot(s, "(min-width: 768px) 540px, 92vw"))}</div>
      </div>
    </section>
  );
}
