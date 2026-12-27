"use client";

import { useState } from "react";
import { captionAiAction } from "@/app/(pt)/app/publicacoes/ia-actions";
import type { Plan, Platform } from "@/generated/prisma/enums";

export type AiInfo = { enabled: boolean; used: number; limit: number; plan: Plan };
type Result = { main: string; perPlatform: Partial<Record<Platform, string>>; hashtags?: string[] };
type Mode = "GENERATE" | "ADAPT" | "FIX" | "HASHTAGS";
const BUSY: Record<Mode, string> = { GENERATE: "Escrevendo…", ADAPT: "Adaptando…", FIX: "Corrigindo…", HASHTAGS: "Buscando hashtags…" };
// Redes que aceitam poucas hashtags: avisa ao sugerir.
const FEW_TAGS: Partial<Record<Platform, string>> = { X: "X", BLUESKY: "Bluesky", THREADS: "Threads" };

const TONE_OPTIONS = [
  { value: "descontraido", label: "Descontraído" },
  { value: "profissional", label: "Profissional" },
  { value: "divertido", label: "Divertido" },
  { value: "inspirador", label: "Inspirador" },
  { value: "promocional", label: "Promocional" },
];

const input = "w-full rounded-lg border border-black/15 px-3 py-2 outline-none focus:border-brand";
const btn = "rounded-full border border-brand/40 px-3 py-1.5 text-sm text-brand hover:bg-brand/5 disabled:opacity-50";

// Painel "Escrever com IA": gera a legenda a partir de uma descrição, adapta por rede, corrige a ortografia
// e sugere hashtags (a pessoa escolhe quais entram na legenda).
export function CaptionAssistant({ ai, caption, platforms, onResult, onAddHashtags }: {
  ai: AiInfo;
  caption: string;
  platforms: Platform[];
  onResult: (mode: "GENERATE" | "ADAPT" | "FIX", r: Result) => void;
  onAddHashtags: (tags: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [brief, setBrief] = useState("");
  const [tone, setTone] = useState("descontraido");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [usage, setUsage] = useState({ used: ai.used, limit: ai.limit });
  const [tags, setTags] = useState<string[]>([]);

  const left = Math.max(0, usage.limit - usage.used);
  const disabled = !ai.enabled || !!busy || left === 0;

  async function run(mode: Mode) {
    setError(null);
    setBusy(BUSY[mode]);
    try {
      const res = await captionAiAction({ mode, brief, tone, caption, platforms });
      if (!res.ok) return setError(res.error);
      setUsage({ used: res.used, limit: res.limit });
      if (mode === "HASHTAGS") setTags(res.result.hashtags ?? []);
      else onResult(mode, res.result);
    } catch {
      setError("Não foi possível falar com a IA agora. Tente de novo.");
    } finally {
      setBusy(null);
    }
  }

  function add(list: string[]) {
    onAddHashtags(list);
    setTags((t) => t.filter((x) => !list.includes(x)));
  }
  const fewTags = platforms.flatMap((p) => FEW_TAGS[p] ?? []);

  const usageLine = !ai.enabled
    ? "O assistente de legendas ainda não está disponível."
    : usage.limit === 0
      ? <>As legendas com IA fazem parte dos planos pagos. <a href="/app/plano" className="text-brand">Ver planos</a></>
    : left === 0
      ? ai.plan !== "PRO"
        ? <>Você usou as {usage.limit} legendas com IA do mês. <a href="/app/plano" className="text-brand">Assine o Pro</a> para ter mais.</>
        : <>Você usou as {usage.limit} legendas com IA do mês. O limite renova no dia 1º.</>
      : `${left} de ${usage.limit} usos da IA restantes este mês.`;

  return (
    <div className="rounded-xl border border-brand/20 bg-brand/5 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" onClick={() => setOpen((v) => !v)} className="text-sm font-medium text-brand">
          ✨ {open ? "Fechar assistente" : "Escrever com IA"}
        </button>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={disabled || !caption.trim()} onClick={() => run("FIX")} className={btn}
            title="Corrige ortografia, acentuação e pontuação sem mudar o texto">
            Corrigir ortografia
          </button>
          <button type="button" disabled={disabled || !caption.trim() || platforms.length === 0} onClick={() => run("ADAPT")} className={btn}
            title={platforms.length === 0 ? "Escolha as contas primeiro" : "Cria uma versão da legenda para cada rede escolhida"}>
            Adaptar para cada rede
          </button>
          <button type="button" disabled={disabled || (!caption.trim() && !brief.trim())} onClick={() => run("HASHTAGS")} className={btn}
            title="A IA lê a legenda e sugere hashtags; você escolhe quais entram">
            # Sugerir hashtags
          </button>
        </div>
      </div>

      {tags.length > 0 && (
        <div className="mt-3 rounded-lg border border-brand/15 bg-white p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium">Hashtags sugeridas <span className="font-normal text-black/50">· clique para colocar na legenda</span></p>
            <div className="flex gap-3 text-sm">
              <button type="button" onClick={() => add(tags)} className="font-medium text-brand">Adicionar todas</button>
              <button type="button" onClick={() => setTags([])} className="text-black/50 hover:text-black">Fechar</button>
            </div>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {tags.map((t) => (
              <button key={t} type="button" onClick={() => add([t])}
                className="rounded-full bg-brand/10 px-3 py-1 text-sm text-brand hover:bg-brand hover:text-white">
                {t}
              </button>
            ))}
          </div>
          {fewTags.length > 0 && (
            <p className="mt-2 text-xs text-black/50">Dica: no {fewTags.join(", ").replace(/, ([^,]*)$/, " e no $1")} o ideal é usar só {fewTags.includes("Threads") && fewTags.length === 1 ? "1 hashtag" : "1 ou 2 hashtags"}. Use &quot;Legenda diferente por rede&quot; para deixar menos nessas redes.</p>
          )}
        </div>
      )}

      {open && (
        <div className="mt-3 flex flex-col gap-3">
          <label className="text-sm">Sobre o que é o post?
            <textarea value={brief} onChange={(e) => setBrief(e.target.value)} rows={3} maxLength={3000}
              placeholder="Ex.: bolo de pote de morango, R$ 12, entrega no bairro até sábado"
              className={`${input} mt-1 bg-white`} />
          </label>
          <div className="flex flex-wrap items-end gap-3">
            <label className="text-sm">Tom
              <select value={tone} onChange={(e) => setTone(e.target.value)} className={`${input} mt-1 bg-white`}>
                {TONE_OPTIONS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </label>
            <button type="button" disabled={disabled || !brief.trim()} onClick={() => run("GENERATE")}
              className="rounded-xl bg-brand font-semibold px-4 py-2 text-sm font-medium text-white hover:bg-brand-dark disabled:opacity-50">
              Gerar legenda
            </button>
          </div>
          <p className="text-xs text-black/50">A IA cria uma legenda geral e uma versão para cada rede escolhida ({platforms.includes("X") ? "até 280 caracteres no X, " : ""}{platforms.includes("BLUESKY") ? "até 300 no Bluesky, " : ""}{platforms.includes("YOUTUBE") ? "título na primeira linha no YouTube, " : ""}{platforms.includes("PINTEREST") ? "título na primeira linha no Pinterest, " : ""}hashtags no Instagram e TikTok). Revise antes de publicar.</p>
        </div>
      )}

      {busy && <p className="mt-2 text-sm text-black/60">{busy}</p>}
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      <p className="mt-2 text-xs text-black/50">{usageLine}</p>
    </div>
  );
}
