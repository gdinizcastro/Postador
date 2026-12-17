import Link from "next/link";
import { ACTIVE_PLATFORMS } from "@/lib/features";
import { PLATFORM_LABEL } from "@/lib/format";

const FEATURES = [
  { t: "Cada rede do seu jeito", d: "Facebook e Instagram são publicados de forma independente, nada de “compartilhar” de uma rede para outra." },
  { t: "Agende e esqueça", d: "Escolha dia e hora. O Postador publica sozinho e avisa se alguma rede recusar." },
  { t: "Várias empresas", d: "Organize as contas por empresa e troque de uma para outra no topo da tela." },
  { t: "Tudo à vista", d: "Veja o que está agendado, o que foi publicado e o que deu erro, com botão para tentar de novo." },
];

export default function Home() {
  return (
    <div className="mx-auto max-w-5xl px-6">
      <section className="py-20 md:py-28">
        <p className="text-sm font-medium uppercase tracking-widest text-brand">{(["INSTAGRAM", "FACEBOOK", "TIKTOK", "YOUTUBE", "PINTEREST", "THREADS", "BLUESKY", "X"] as const).filter((p) => ACTIVE_PLATFORMS.includes(p)).map((p) => PLATFORM_LABEL[p]).join(" · ")}</p>
        <h1 className="mt-4 max-w-3xl text-4xl font-bold leading-tight md:text-6xl">
          Publique em todas as suas redes de um lugar só.
        </h1>
        <p className="mt-6 max-w-2xl text-lg text-black/70">
          Envie a foto ou o vídeo uma vez, escreva a legenda e escolha onde e quando publicar.
        </p>
        <div className="mt-8 flex gap-3">
          <Link href="/cadastrar" className="rounded-full bg-brand px-6 py-3 font-medium text-white hover:bg-brand-dark">Criar conta grátis</Link>
          <Link href="/precos" className="rounded-full border border-black/15 px-6 py-3 font-medium hover:border-black/40">Ver planos</Link>
        </div>
      </section>
      <section className="grid gap-6 pb-24 md:grid-cols-2">
        {FEATURES.map((f) => (
          <div key={f.t} className="rounded-2xl bg-white p-6 border border-black/5">
            <h2 className="font-semibold">{f.t}</h2>
            <p className="mt-2 text-black/70">{f.d}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
