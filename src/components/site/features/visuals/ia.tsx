import type { Platform } from "@/generated/prisma/enums";
import { PlatformIcon } from "@/components/PlatformIcon";
import { IconChart, IconImage, IconPlay, IconSparkle, IconVideo } from "@/components/site/icons";
import { FakePhoto, Frame, Visual } from "./shared";

// Primeira dobra: o estúdio de IA criando imagens e um vídeo a partir de uma descrição.
export function AiHero() {
  return (
    <Visual label="Estúdio de IA do Postador.site: a pessoa descreve a imagem e a IA cria quatro opções e um vídeo curto">
      <Frame title="Estúdio de IA" dark>
        <div className="flex gap-1.5 text-[11px] font-bold">
          <span className="flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-ink"><IconImage className="size-3.5" />Imagem</span>
          <span className="flex items-center gap-1 rounded-full bg-white/8 px-2.5 py-1 text-white/60"><IconVideo className="size-3.5" />Vídeo</span>
          <span className="flex items-center gap-1 rounded-full bg-white/8 px-2.5 py-1 text-white/60"><IconChart className="size-3.5" />Concorrência</span>
        </div>
        <div className="mt-3 flex items-center gap-2 rounded-xl border border-white/10 bg-white/[.04] p-3">
          <IconSparkle className="size-4 flex-none text-[#C3B5FD]" />
          <span className="anim-type flex-1 text-[13px]" style={{ animationDuration: "6s" }}>Pão de queijo numa mesa de madeira, luz da manhã</span>
          <span className="rounded-lg bg-[#7A5AF8] px-2.5 py-1 text-[11px] font-bold">Criar</span>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="relative aspect-square overflow-hidden rounded-xl">
              <div className="anim-shimmer absolute inset-0 opacity-20" />
              <FakePhoto variant={[0, 3, 4][i]} className={`seq-${i + 2} absolute inset-0`} />
            </div>
          ))}
          <div className="relative col-span-3 overflow-hidden rounded-xl bg-white/[.04] p-3">
            <div className="flex items-center gap-3">
              <FakePhoto variant={1} className="h-14 w-10 flex-none rounded-md" />
              <span className="min-w-0 flex-1 text-xs"><strong className="block text-sm">Vídeo de 8 segundos</strong><span className="text-white/55">Criando… pode sair desta página</span></span>
              <span className="anim-spin size-5 rounded-full border-2 border-white/20 border-t-[#C3B5FD]" />
            </div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="anim-progress h-full rounded-full bg-[#7A5AF8]" /></div>
          </div>
        </div>
      </Frame>
    </Visual>
  );
}

// Legenda com IA: tom de voz, adaptação por rede e hashtags.
export function CaptionAiVisual() {
  const per: { p: Platform; t: string }[] = [
    { p: "INSTAGRAM", t: "Fornada nova saindo agora! 🥖✨ Vem buscar o seu quentinho." },
    { p: "TIKTOK", t: "POV: você chegou bem na hora da fornada 🥖🔥" },
    { p: "THREADS", t: "Tem coisa melhor que pão saindo do forno às 7h?" },
  ];
  return (
    <Visual label="Assistente de legendas: escolha o tom, a IA escreve a legenda, adapta para cada rede e sugere hashtags">
      <Frame title="Escrever com IA">
        <div className="flex flex-wrap gap-1.5">
          {["Descontraído", "Profissional", "Divertido", "Inspirador", "Promocional"].map((t, i) => (
            <span key={t} className={`rounded-full px-2.5 py-1 text-xs font-bold ${i === 0 ? "bg-[#7A5AF8] text-white" : "bg-[#F4F1FF] text-[#6941C6]"}`}>{t}</span>
          ))}
        </div>
        <ul className="mt-4 space-y-2">
          {per.map((r, i) => (
            <li key={r.p} className={`seq-${i + 1} flex items-start gap-2.5 rounded-xl bg-[#F6F7F9] p-2.5`}>
              <PlatformIcon platform={r.p} size="sm" />
              <span className="text-sm">{r.t}</span>
            </li>
          ))}
        </ul>
        <div className="seq-4 mt-3 flex flex-wrap gap-1.5">
          {["#padaria", "#pãoquentinho", "#cafédamanhã", "#feitocomamor"].map((h) => <span key={h} className="rounded-full border border-brand/30 px-2.5 py-0.5 text-xs font-semibold text-brand">{h}</span>)}
        </div>
        <p className="seq-5 mt-3 text-xs text-black/50">Também corrige a ortografia da sua legenda.</p>
      </Frame>
    </Visual>
  );
}

// Imagens criadas a partir de uma descrição.
export function ImagesVisual() {
  return (
    <Visual label="Quatro imagens sendo criadas pela IA a partir de uma descrição">
      <div className="mx-auto grid max-w-sm grid-cols-2 gap-3">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="relative aspect-square overflow-hidden rounded-2xl shadow-[0_14px_30px_rgba(14,17,22,.12)]">
            <div className="anim-shimmer absolute inset-0" />
            <FakePhoto variant={i + 1} className={`seq-${i + 1} absolute inset-0`} />
          </div>
        ))}
      </div>
    </Visual>
  );
}

// Vídeo curto vertical, pronto para Reels, TikTok e Shorts.
export function VideoVisual() {
  return (
    <Visual label="Vídeo curto vertical de 8 segundos criado pela IA, pronto para Reels, TikTok e Shorts" className="flex justify-center">
      <div className="relative w-52 rounded-[2.2rem] border-[7px] border-night bg-night shadow-[0_30px_60px_rgba(14,17,22,.25)]">
        <div className="relative overflow-hidden rounded-[1.7rem]">
          <FakePhoto variant={3} className="aspect-[9/16]" />
          <span className="anim-pulse absolute inset-0 m-auto flex size-14 items-center justify-center rounded-full bg-white/90 text-ink"><IconPlay className="size-6" /></span>
          <div className="absolute inset-x-3 bottom-3">
            <div className="h-1 overflow-hidden rounded-full bg-white/40"><div className="anim-progress h-full bg-white" style={{ animationDuration: "8s", animationTimingFunction: "linear" }} /></div>
            <p className="mt-1.5 text-right text-[11px] font-bold text-white drop-shadow">0:08</p>
          </div>
        </div>
      </div>
      <div className="absolute right-0 top-8 hidden flex-col gap-2 sm:flex">
        {(["INSTAGRAM", "TIKTOK", "YOUTUBE"] as Platform[]).map((p, i) => (
          <span key={p} className={`seq-${i + 2} flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-xs font-bold shadow-md`}><PlatformIcon platform={p} size="xs" />{["Reels", "TikTok", "Shorts"][i]}</span>
        ))}
      </div>
    </Visual>
  );
}

// Análise da concorrência: um relatório escrito pela IA.
export function AnalysisVisual() {
  const lines = [
    ["O que mais funciona", "Vídeos curtos de bastidores, postados de manhã cedo."],
    ["Frequência", "4 a 5 posts por semana, mais Reels que fotos."],
    ["Oportunidade", "Ninguém da região mostra receitas. Comece por aí."],
  ];
  return (
    <Visual label="Relatório da IA sobre um concorrente: o que funciona, a frequência de posts e oportunidades">
      <Frame title="Análise da concorrência · @padariavizinha">
        <ul className="space-y-3">
          {lines.map(([t, d], i) => (
            <li key={t} className={`seq-${i + 1} rounded-xl border-l-4 border-[#7A5AF8] bg-[#F4F1FF]/60 px-3.5 py-2.5`}>
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#6941C6]">{t}</p>
              <p className="mt-0.5 text-sm">{d}</p>
            </li>
          ))}
        </ul>
        <p className="seq-4 mt-3 text-xs text-black/50">A IA pesquisa só o que é público na internet.</p>
      </Frame>
    </Visual>
  );
}
