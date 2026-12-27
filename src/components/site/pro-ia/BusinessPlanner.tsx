"use client";

import { useState } from "react";
import type { Platform } from "@/generated/prisma/enums";
import { PlatformIcon } from "@/components/PlatformIcon";
import { IconChart, IconImage, IconSparkle, IconVideo } from "@/components/site/icons";

type Kind = "imagem" | "video" | "legenda" | "analise";
const KIND: Record<Kind, { label: string; Icon: typeof IconImage; bg: string; fg: string }> = {
  imagem: { label: "Imagem com IA", Icon: IconImage, bg: "#DCE9FF", fg: "#0857C3" },
  video: { label: "Vídeo com IA", Icon: IconVideo, bg: "#0E1116", fg: "#FFFFFF" },
  legenda: { label: "Sua foto + legenda com IA", Icon: IconSparkle, bg: "#D9F8E6", fg: "#0F6B43" },
  analise: { label: "Ideia da análise", Icon: IconChart, bg: "#FFEFC2", fg: "#7A5200" },
};

type Business = { name: string; pain: string; fix: string; week: { d: string; kind: Kind; t: string; p: Platform[] }[] };

// Exemplos de uso por tipo de negócio (ilustrativos). Só usam recursos que existem no Pro + IA.
const BUSINESSES: Business[] = [
  {
    name: "Doces e comida",
    pain: "O produto é lindo, mas a foto da bancada não faz jus.",
    fix: "Envie a foto do bolo e peça “numa mesa de festa”. A IA monta a cena e você agenda antes de ligar o forno.",
    week: [
      { d: "Segunda", kind: "imagem", t: "O bolo da vitrine numa mesa de aniversário", p: ["INSTAGRAM", "FACEBOOK"] },
      { d: "Quarta", kind: "video", t: "A cobertura escorrendo devagar", p: ["TIKTOK", "INSTAGRAM"] },
      { d: "Quinta", kind: "analise", t: "Três perguntas que todo cliente faz antes de encomendar", p: ["THREADS", "FACEBOOK"] },
      { d: "Sábado", kind: "legenda", t: "Encomendas abertas para o fim de semana", p: ["INSTAGRAM", "FACEBOOK"] },
    ],
  },
  {
    name: "Beleza e estética",
    pain: "A agenda está cheia e não sobra tempo para postar.",
    fix: "Separe meia hora na segunda, deixe a semana agendada e atenda com calma. O Postador.site publica entre um atendimento e outro.",
    week: [
      { d: "Segunda", kind: "legenda", t: "O resultado da semana, com a sua foto", p: ["INSTAGRAM", "FACEBOOK"] },
      { d: "Terça", kind: "analise", t: "Quanto tempo dura cada procedimento", p: ["THREADS", "INSTAGRAM"] },
      { d: "Quinta", kind: "video", t: "Detalhe do ambiente do seu espaço", p: ["TIKTOK", "INSTAGRAM"] },
      { d: "Sexta", kind: "imagem", t: "Horários livres para sábado", p: ["INSTAGRAM", "FACEBOOK"] },
    ],
  },
  {
    name: "Loja e moda",
    pain: "Chega coleção nova e falta foto boa para mostrar tudo.",
    fix: "Use até 4 fotos de referência por imagem e crie cenários diferentes para a mesma peça, sem montar um estúdio.",
    week: [
      { d: "Segunda", kind: "imagem", t: "A bolsa nova num café da cidade", p: ["INSTAGRAM", "PINTEREST"] },
      { d: "Quarta", kind: "video", t: "O tecido em movimento", p: ["TIKTOK", "INSTAGRAM"] },
      { d: "Sexta", kind: "analise", t: "Um look, três ocasiões", p: ["PINTEREST", "FACEBOOK"] },
      { d: "Domingo", kind: "legenda", t: "Últimas peças da coleção", p: ["INSTAGRAM", "FACEBOOK"] },
    ],
  },
  {
    name: "Serviços e aulas",
    pain: "Você entende do assunto, mas trava na hora de escrever.",
    fix: "Conte a ideia em uma frase. A IA escreve no tom que você escolher e adapta o texto para cada rede.",
    week: [
      { d: "Segunda", kind: "analise", t: "O erro mais comum de quem está começando", p: ["THREADS", "FACEBOOK"] },
      { d: "Terça", kind: "legenda", t: "Bastidores do seu dia de trabalho", p: ["INSTAGRAM", "FACEBOOK"] },
      { d: "Quinta", kind: "imagem", t: "Checklist ilustrado para salvar", p: ["PINTEREST", "INSTAGRAM"] },
      { d: "Sexta", kind: "video", t: "Abertura para a sua dica da semana", p: ["TIKTOK", "INSTAGRAM"] },
    ],
  },
  {
    name: "Várias marcas",
    pain: "Trocar de login o dia todo e torcer para não postar na conta errada.",
    fix: "Cada empresa fica com as próprias redes, ideias e calendário. Você troca de marca no topo da tela.",
    week: [
      { d: "Segunda", kind: "imagem", t: "Padaria: fornada das 7h", p: ["INSTAGRAM", "FACEBOOK"] },
      { d: "Terça", kind: "legenda", t: "Pet shop: antes e depois do banho", p: ["TIKTOK", "INSTAGRAM"] },
      { d: "Quinta", kind: "analise", t: "Academia: treino para quem tem 20 minutos", p: ["THREADS", "FACEBOOK"] },
      { d: "Sexta", kind: "video", t: "Floricultura: buquê do fim de semana", p: ["PINTEREST", "INSTAGRAM"] },
    ],
  },
];

export function BusinessPlanner() {
  const [i, setI] = useState(0);
  const b = BUSINESSES[i];
  return (
    <div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Escolha o tipo do seu negócio">
        {BUSINESSES.map((x, k) => (
          <button key={x.name} type="button" aria-pressed={k === i} onClick={() => setI(k)}
            className={`min-h-11 rounded-full px-5 py-2.5 font-bold transition-colors ${k === i ? "bg-night text-white" : "bg-white text-ink ring-1 ring-black/15 hover:ring-black/40"}`}>
            {x.name}
          </button>
        ))}
      </div>
      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_1.5fr] lg:gap-14" aria-live="polite">
        <div className="lg:min-h-[330px]">
          <p className="text-2xl font-black leading-snug tracking-tight md:text-3xl">{b.pain}</p>
          <p className="mt-4 text-lg leading-relaxed text-black/70">{b.fix}</p>
        </div>
        <ul className="overflow-hidden rounded-3xl bg-white shadow-[0_20px_50px_rgba(14,17,22,.08)]">
          {b.week.map((w, k) => {
            const { label, Icon, bg, fg } = KIND[w.kind];
            return (
              <li key={w.d} className={`grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 px-5 py-4 sm:grid-cols-[84px_1fr_auto] sm:px-7 ${k ? "border-t border-black/8" : ""}`}>
                <span className="col-span-2 text-sm font-bold text-black/60 sm:col-span-1">{w.d}</span>
                <span className="min-w-0">
                  <span className="block font-bold leading-snug">{w.t}</span>
                  <span className="mt-1.5 inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[13px] font-semibold" style={{ background: bg, color: fg }}><Icon className="size-3.5" />{label}</span>
                </span>
                <span className="flex gap-1.5">{w.p.map((p) => <PlatformIcon key={p} platform={p} size="sm" />)}</span>
              </li>
            );
          })}
        </ul>
      </div>
      <p className="mt-4 text-sm text-black/60">Semanas de exemplo, para mostrar como cada recurso entra na rotina.</p>
    </div>
  );
}
