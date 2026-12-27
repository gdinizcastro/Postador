"use client";

import { useEffect, useState } from "react";
import type { Platform } from "@/generated/prisma/enums";
import { PlatformIcon } from "@/components/PlatformIcon";
import { IconSparkle } from "./icons";

type Row = { platform: Platform | "AI"; text: string; tag: string; tone: "ok" | "info" | "ai" | "wait" };
const TONE: Record<Row["tone"], string> = {
  ok: "bg-[#163A2A] text-go",
  info: "bg-[#16305A] text-[#8DB8FA]",
  ai: "bg-[#2A2350] text-[#C3B5FD]",
  wait: "bg-[#3A3216] text-[#F5C451]",
};

const STEPS: { title: string; text: string; screen: string; rows: Row[] }[] = [
  {
    title: "Conecte suas redes",
    text: "Entre com a conta de cada rede, em poucos cliques.",
    screen: "Contas conectadas",
    rows: [
      { platform: "INSTAGRAM", text: "@sualoja", tag: "Conectada", tone: "ok" },
      { platform: "FACEBOOK", text: "Sua Loja", tag: "Conectada", tone: "ok" },
      { platform: "TIKTOK", text: "@sualoja", tag: "Conectada", tone: "ok" },
      { platform: "YOUTUBE", text: "Sua Loja", tag: "Conectar", tone: "info" },
    ],
  },
  {
    title: "Envie a mídia e a legenda",
    text: "Uma foto ou vídeo, uma legenda, e marque onde publicar. A IA ajuda a escrever.",
    screen: "Nova publicação · vídeo enviado",
    rows: [
      { platform: "AI", text: "Legenda sugerida pela IA", tag: "Pronta", tone: "ai" },
      { platform: "INSTAGRAM", text: "Reels", tag: "Marcado", tone: "info" },
      { platform: "TIKTOK", text: "Vídeo", tag: "Marcado", tone: "info" },
      { platform: "YOUTUBE", text: "Shorts", tag: "Marcado", tone: "info" },
    ],
  },
  {
    title: "Escolha a hora e pronto",
    text: "O Postador.site publica sozinho e avisa se algo der errado.",
    screen: "Agendado para hoje, 18:00",
    rows: [
      { platform: "INSTAGRAM", text: "Promoção de Natal", tag: "Publicado", tone: "ok" },
      { platform: "FACEBOOK", text: "Promoção de Natal", tag: "Publicado", tone: "ok" },
      { platform: "TIKTOK", text: "Promoção de Natal", tag: "Publicado", tone: "ok" },
      { platform: "YOUTUBE", text: "Promoção de Natal", tag: "Na fila", tone: "wait" },
    ],
  },
];

// "Como funciona": passa sozinho pelos 3 passos (parado se o sistema pede menos movimento); clicar escolhe o passo.
export function HowItWorks() {
  const [step, setStep] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (paused || mq.matches) return;
    const t = setInterval(() => setStep((s) => (s + 1) % STEPS.length), 3800);
    return () => clearInterval(t);
  }, [paused]);
  const current = STEPS[step];
  return (
    <div className="flex flex-wrap items-center gap-12">
      <div className="min-w-0 flex-[1_1_420px]">
        <p className="text-sm font-extrabold tracking-[.12em] text-brand">COMO FUNCIONA</p>
        <h2 className="mt-3 text-4xl font-black leading-tight tracking-tight md:text-5xl">Em 3 passos, sua semana está agendada</h2>
        <div className="mt-8 flex flex-col gap-3">
          {STEPS.map((s, i) => (
            <button
              key={s.title}
              type="button"
              onClick={() => { setStep(i); setPaused(true); }}
              aria-pressed={i === step}
              className={`flex items-start gap-4 rounded-2xl border-2 px-5 py-4 text-left transition-colors ${i === step ? "border-brand bg-[#F0F6FF]" : "border-black/10 bg-white hover:border-black/25"}`}
            >
              <span className={`flex size-10 flex-none items-center justify-center rounded-full font-extrabold text-white ${i === step ? "bg-brand" : "bg-[#B9C0CB]"}`}>{i + 1}</span>
              <span>
                <span className="block text-lg font-extrabold">{s.title}</span>
                <span className="mt-1 block text-[15px] leading-relaxed text-black/65">{s.text}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
      <div className="flex min-h-[340px] min-w-0 flex-[1_1_440px] flex-col gap-3.5 rounded-3xl bg-night p-7 text-white" aria-live="polite">
        <div className="flex gap-1.5" aria-hidden><span className="size-2.5 rounded-full bg-white/20" /><span className="size-2.5 rounded-full bg-white/20" /><span className="size-2.5 rounded-full bg-white/20" /></div>
        <p className="text-[13px] font-semibold text-white/55">{current.screen}</p>
        {current.rows.map((r) => (
          <div key={r.text + r.platform} className="flex items-center gap-3 rounded-xl bg-night-2 px-3.5 py-3">
            {r.platform === "AI"
              ? <span className="flex size-8 items-center justify-center rounded-lg bg-[#7A5AF8]"><IconSparkle className="size-4" /></span>
              : <PlatformIcon platform={r.platform} size="sm" className="size-8!" />}
            <span className="flex-1 text-[15px]">{r.text}</span>
            <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${TONE[r.tone]}`}>{r.tag}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
