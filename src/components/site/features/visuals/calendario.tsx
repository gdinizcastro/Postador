import type { Platform } from "@/generated/prisma/enums";
import { PlatformIcon } from "@/components/PlatformIcon";
import { IconPlus, IconRetry } from "@/components/site/icons";
import { FakePhoto, Frame, Tag, Visual } from "./shared";

const WEEK = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
type Ev = { p: Platform; t: string; tone: "ok" | "info" | "err" };
const TONE = { ok: "bg-[#E7F9EF] text-[#0F6B43]", info: "bg-[#EEF5FF] text-[#0857C3]", err: "bg-[#FEECEB] text-[#B42318]" };

// Posts espalhados pelo mês (índice da célula → eventos).
const MONTH: Record<number, Ev[]> = {
  1: [{ p: "INSTAGRAM", t: "Promoção", tone: "ok" }],
  3: [{ p: "TIKTOK", t: "Bastidores", tone: "ok" }, { p: "FACEBOOK", t: "Promoção", tone: "ok" }],
  6: [{ p: "YOUTUBE", t: "Receita", tone: "ok" }],
  9: [{ p: "PINTEREST", t: "Cardápio", tone: "err" }],
  12: [{ p: "INSTAGRAM", t: "Sorteio", tone: "info" }, { p: "THREADS", t: "Sorteio", tone: "info" }],
  15: [{ p: "TIKTOK", t: "Tutorial", tone: "info" }],
  17: [{ p: "FACEBOOK", t: "Evento", tone: "info" }],
  20: [{ p: "INSTAGRAM", t: "Natal", tone: "info" }, { p: "YOUTUBE", t: "Natal", tone: "info" }],
  24: [{ p: "BLUESKY", t: "Novidade", tone: "info" }],
  26: [{ p: "INSTAGRAM", t: "Reels", tone: "info" }],
  31: [{ p: "TIKTOK", t: "Ano novo", tone: "info" }],
};

function Chip({ e, big = false }: { e: Ev; big?: boolean }) {
  return (
    <span className={`flex items-center gap-1 truncate rounded-md px-1 py-0.5 font-semibold ${big ? "text-xs" : "text-[10px]"} ${TONE[e.tone]}`}>
      <PlatformIcon platform={e.p} size="xs" className="hidden sm:flex" />
      <span className="truncate">{e.t}</span>
    </span>
  );
}

// Primeira dobra: o mês inteiro, com um post sendo arrastado para outro dia.
export function CalendarHero() {
  return (
    <Visual label="Calendário do mês com as publicações de cada dia; um post é arrastado de uma quarta para a sexta-feira seguinte">
      <Frame title="Calendário · Dezembro">
        <div className="mb-3 flex items-center justify-between">
          <p className="text-sm font-extrabold">Dezembro</p>
          <div className="flex gap-1 rounded-full bg-[#F1F2F4] p-1 text-[11px] font-bold">
            <span className="rounded-full bg-white px-2.5 py-0.5 shadow-sm">Mês</span>
            <span className="px-2.5 py-0.5 text-black/50">Semana</span>
          </div>
        </div>
        <div className="grid grid-cols-7 gap-px text-center text-[10px] font-bold text-black/45">
          {WEEK.map((d) => <span key={d} className="pb-1">{d}</span>)}
        </div>
        <div className="relative grid grid-cols-7 overflow-hidden rounded-xl border border-black/8 bg-black/8 [gap:1px]">
          {Array.from({ length: 35 }, (_, i) => (
            <div key={i} className={`flex h-16 flex-col gap-0.5 p-1 sm:h-[72px] ${i === 19 ? "bg-[#F0F6FF]" : "bg-white"}`}>
              <span className={`text-[10px] font-bold ${i === 19 ? "text-brand" : "text-black/40"}`}>{i < 2 ? 29 + i : i > 32 ? i - 32 : i - 1}</span>
              {(MONTH[i] ?? []).map((e, k) => <Chip key={k} e={e} />)}
            </div>
          ))}
          {/* Post arrastado: começa na célula 10 (quarta) e vai para a 19 (sexta da semana seguinte). */}
          <div className="anim-drag pointer-events-none absolute left-[calc(100%/7*3)] top-[20%] h-[20%] w-[calc(100%/7)] p-1 pt-[18px]" style={{ "--dx": "200%", "--dy": "100%" } as React.CSSProperties}>
            <div className="relative">
              <Chip e={{ p: "INSTAGRAM", t: "Lançamento", tone: "info" }} />
              <svg viewBox="0 0 24 24" className="absolute -bottom-4 right-0 size-5 drop-shadow" aria-hidden><path d="M5 3l14 8-6 2-3 6z" fill="#1F2328" stroke="#fff" strokeWidth="1.5" /></svg>
            </div>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-3 text-[11px] font-semibold text-black/60">
          <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-[#14915A]" />Publicado</span>
          <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-brand" />Agendado</span>
          <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-[#B42318]" />Com erro</span>
        </div>
      </Frame>
    </Visual>
  );
}

// Visão da semana: cada dia com os posts e os horários.
export function WeekVisual() {
  const days: { d: string; n: number; ev: (Ev & { h: string })[] }[] = [
    { d: "Seg", n: 14, ev: [{ p: "INSTAGRAM", t: "Bom dia", tone: "ok", h: "08:00" }] },
    { d: "Ter", n: 15, ev: [{ p: "TIKTOK", t: "Tutorial", tone: "info", h: "12:00" }, { p: "YOUTUBE", t: "Tutorial", tone: "info", h: "12:00" }] },
    { d: "Qua", n: 16, ev: [{ p: "FACEBOOK", t: "Evento", tone: "info", h: "18:30" }] },
    { d: "Qui", n: 17, ev: [{ p: "THREADS", t: "Enquete", tone: "info", h: "10:00" }] },
    { d: "Sex", n: 18, ev: [{ p: "INSTAGRAM", t: "Promoção", tone: "info", h: "18:00" }, { p: "PINTEREST", t: "Promoção", tone: "info", h: "18:00" }] },
  ];
  return (
    <Visual label="Calendário na visão da semana, com os horários de cada publicação">
      <Frame title="Calendário · Semana">
        <div className="grid grid-cols-5 gap-2">
          {days.map((day, i) => (
            <div key={day.d} className="min-w-0">
              <p className="text-center text-[11px] font-bold text-black/45">{day.d}</p>
              <p className={`mx-auto mt-0.5 flex size-7 items-center justify-center rounded-full text-sm font-extrabold ${i === 2 ? "bg-brand text-white" : ""}`}>{day.n}</p>
              <div className="mt-2 flex min-h-40 flex-col gap-1.5 rounded-xl bg-[#F6F7F9] p-1.5">
                {day.ev.map((e, k) => (
                  <div key={k} className={`seq-${Math.min(i + 1, 6)} rounded-lg p-1.5 ${TONE[e.tone]}`}>
                    <PlatformIcon platform={e.p} size="xs" />
                    <p className="mt-1 truncate text-[11px] font-bold">{e.t}</p>
                    <p className="text-[10px] opacity-75">{e.h}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Frame>
    </Visual>
  );
}

// Detalhe de um dia: cada post com a sua situação, e o erro com "tentar de novo".
export function DayDetailVisual() {
  return (
    <Visual label="Detalhe de um dia no calendário: posts publicados, agendados e um com erro que pode ser tentado de novo">
      <div className="relative mx-auto max-w-md">
        <div className="rounded-3xl border border-black/8 bg-white p-5 shadow-[0_24px_60px_rgba(14,17,22,.12)]">
          <p className="text-sm font-extrabold">Sexta, 18 de dezembro</p>
          <ul className="mt-4 space-y-3">
            {[
              { p: "INSTAGRAM" as Platform, t: "Promoção de Natal", tag: <Tag>Publicado 09:00</Tag> },
              { p: "TIKTOK" as Platform, t: "Promoção de Natal", tag: <Tag>Publicado 09:00</Tag> },
              { p: "FACEBOOK" as Platform, t: "Horário de fim de ano", tag: <Tag tone="info">Agendado 18:00</Tag> },
              { p: "PINTEREST" as Platform, t: "Cardápio de Natal", tag: <Tag tone="err">Erro</Tag> },
            ].map((r, i) => (
              <li key={i} className={`seq-${i + 1} flex items-center gap-3`}>
                <FakePhoto variant={i} className="size-10 flex-none rounded-lg" />
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-bold">{r.t}</span><span className="flex items-center gap-1 text-xs text-black/50"><PlatformIcon platform={r.p} size="xs" /> {r.p.charAt(0) + r.p.slice(1).toLowerCase()}</span></span>
                {r.tag}
              </li>
            ))}
          </ul>
          <div className="seq-5 mt-4 flex items-center justify-between gap-3 rounded-2xl bg-[#FEECEB] p-3 text-sm">
            <span className="text-[#B42318]">A conta do Pinterest precisa ser reconectada.</span>
            <span className="anim-glow inline-flex flex-none items-center gap-1 rounded-lg bg-brand px-2.5 py-1.5 text-xs font-bold text-white"><IconRetry className="size-3.5" /> Tentar de novo</span>
          </div>
        </div>
      </div>
    </Visual>
  );
}

// Clicar no "+" de um dia abre a nova publicação já com a data.
export function NewFromDayVisual() {
  return (
    <Visual label="Botão de mais em um dia do calendário abrindo a nova publicação já com aquela data">
      <div className="flex flex-wrap items-center justify-center gap-6">
        <div className="relative w-40 rounded-2xl border-2 border-brand bg-[#F0F6FF] p-3">
          <p className="text-sm font-extrabold text-brand">21</p>
          <p className="text-xs text-black/50">Segunda</p>
          <span className="anim-pulse absolute right-3 top-3 flex size-8 items-center justify-center rounded-full bg-brand text-white"><IconPlus className="size-4" /></span>
          <div className="mt-6 h-6 rounded-md bg-white/70" />
        </div>
        <div className="seq-2 w-64 rounded-3xl border border-black/8 bg-white p-4 shadow-[0_24px_60px_rgba(14,17,22,.12)]">
          <p className="text-sm font-extrabold">Nova publicação</p>
          <div className="mt-3 rounded-xl border border-black/10 px-3 py-2 text-xs text-black/60">Data: <strong className="text-ink">21/12, 09:00</strong></div>
          <div className="seq-3 mt-2 flex gap-1.5">
            {(["INSTAGRAM", "FACEBOOK", "TIKTOK"] as Platform[]).map((p) => <PlatformIcon key={p} platform={p} size="sm" />)}
          </div>
          <div className="seq-4 mt-3 rounded-xl bg-brand py-2 text-center text-xs font-bold text-white">Agendar</div>
        </div>
      </div>
    </Visual>
  );
}

// Arrastar e soltar: o post sai da quarta e vai para a sexta, mantendo o horário.
export function DragVisual() {
  const days = [["Qua", "16"], ["Qui", "17"], ["Sex", "18"]];
  return (
    <Visual label="Um post sendo arrastado da quarta-feira para a sexta-feira no calendário, mantendo o horário das 18h">
      <div className="mx-auto max-w-md rounded-3xl border border-black/8 bg-white p-5 shadow-[0_24px_60px_rgba(14,17,22,.12)]">
        <div className="relative grid grid-cols-3 gap-3">
          {days.map(([d, n], i) => (
            <div key={d} className={`h-40 rounded-2xl border-2 p-2.5 ${i === 2 ? "border-dashed border-brand bg-[#F0F6FF]" : "border-transparent bg-[#F6F7F9]"}`}>
              <p className="text-xs font-bold text-black/45">{d}</p>
              <p className="text-lg font-black">{n}</p>
            </div>
          ))}
          <div className="anim-drag absolute left-0 top-16 w-[calc((100%-24px)/3)] px-2.5" style={{ "--dx": "calc(200% + 24px)", "--dy": "0px" } as React.CSSProperties}>
            <div className="relative rounded-xl bg-[#EEF5FF] p-2 text-[#0857C3]">
              <PlatformIcon platform="INSTAGRAM" size="xs" />
              <p className="mt-1 text-xs font-bold">Lançamento</p>
              <p className="text-[11px] opacity-75">18:00</p>
              <svg viewBox="0 0 24 24" className="absolute -bottom-3 -right-1 size-6 drop-shadow" aria-hidden><path d="M5 3l14 8-6 2-3 6z" fill="#1F2328" stroke="#fff" strokeWidth="1.5" /></svg>
            </div>
          </div>
        </div>
      </div>
    </Visual>
  );
}
