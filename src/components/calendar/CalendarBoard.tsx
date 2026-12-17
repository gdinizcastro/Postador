"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useOptimistic, useState, useTransition } from "react";
import { movePostAction } from "@/app/app/calendario/actions";
import { cancelAction, rescheduleAction, retryAction } from "@/app/app/publicacoes/actions";
import { LocalDateTimeInput } from "@/components/posts/LocalDateTimeInput";
import type { CalendarEvent, CalendarStatus, CalendarView } from "@/lib/calendar";
import { formatDateTime, PLATFORM_COLOR, PLATFORM_LABEL } from "@/lib/format";

const WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const MONTH_VISIBLE = 3; // no mês, mostra até 3 por dia e um "+N" que abre a semana

export const STATUS_STYLE: Record<CalendarStatus, { label: string; bar: string; badge: string }> = {
  agendada: { label: "Agendada", bar: "border-l-sky-500", badge: "bg-sky-50 text-sky-800" },
  publicando: { label: "Publicando", bar: "border-l-amber-500", badge: "bg-amber-50 text-amber-800" },
  publicada: { label: "Publicada", bar: "border-l-emerald-500", badge: "bg-emerald-50 text-emerald-800" },
  parcial: { label: "Parcial", bar: "border-l-orange-500", badge: "bg-orange-50 text-orange-800" },
  erro: { label: "Com erro", bar: "border-l-red-500", badge: "bg-red-50 text-red-800" },
};

const PLATFORM_SHORT = { FACEBOOK: "FB", INSTAGRAM: "IG", TIKTOK: "TT", X: "X", BLUESKY: "BS", THREADS: "TH", YOUTUBE: "YT", PINTEREST: "PI" } as const;
const TARGET_STATUS = {
  PENDING: { label: "Aguardando", cls: "text-sky-700" },
  PUBLISHED: { label: "Publicado", cls: "text-emerald-700" },
  FAILED: { label: "Erro", cls: "text-red-700" },
} as const;

const btn = "rounded-full border border-black/15 px-3 py-1 text-xs font-medium hover:border-brand hover:text-brand";

export function CalendarBoard({ view, days, month, today, events, back, weekHref, newPostHref }: {
  view: CalendarView;
  days: string[];
  month: string; // "2026-12": dias de outros meses ficam apagados na visão mensal
  today: string;
  events: CalendarEvent[];
  back: string;
  weekHref: Record<string, string>;
  newPostHref: string; // termina em "data=": o dia é acrescentado
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  // Dia escolhido no arraste, mostrado na hora; volta sozinho se o servidor recusar.
  const [placed, moveOptimistic] = useOptimistic(events, (list, m: { id: string; day: string }) =>
    list.map((e) => (e.id === m.id ? { ...e, day: m.day } : e)));
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  const byDay = new Map<string, CalendarEvent[]>();
  for (const e of placed) byDay.set(e.day, [...(byDay.get(e.day) ?? []), e]);
  const open = placed.find((e) => e.id === openId) ?? null;

  function drop(day: string) {
    const id = dragging;
    setDragging(null);
    setOver(null);
    const ev = placed.find((e) => e.id === id);
    if (!ev || ev.day === day) return;
    if (day < today) return setError("Não dá para agendar num dia que já passou.");
    setError(null);
    startTransition(async () => {
      moveOptimistic({ id: ev.id, day });
      const res = await movePostAction(ev.id, day);
      if (res.error) setError(res.error);
      else router.refresh();
    });
  }

  return (
    <div className="mt-4">
      {error && <p role="alert" className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <div className={`overflow-hidden rounded-2xl border border-black/10 bg-white ${pending ? "opacity-80" : ""}`}>
        <div className="grid grid-cols-7 border-b border-black/10 bg-paper text-center text-xs font-medium text-black/60">
          {WEEKDAYS.map((w) => <div key={w} className="py-2">{w}</div>)}
        </div>
        <div className="grid grid-cols-7">
          {days.map((day, i) => {
            const list = byDay.get(day) ?? [];
            const outside = view === "mes" && !day.startsWith(month);
            const visible = view === "mes" ? list.slice(0, MONTH_VISIBLE) : list;
            const past = day < today;
            return (
              <div
                key={day}
                data-day={day}
                onDragOver={(e) => { if (dragging && !past) { e.preventDefault(); setOver(day); } }}
                onDragLeave={() => setOver((o) => (o === day ? null : o))}
                onDrop={(e) => { e.preventDefault(); drop(day); }}
                className={`group relative flex flex-col gap-1 border-black/5 p-1.5 ${i % 7 ? "border-l" : ""} ${i >= 7 ? "border-t" : ""}
                  ${view === "mes" ? "min-h-28" : "min-h-96"} ${outside ? "bg-black/[0.02] text-black/35" : ""}
                  ${over === day ? "bg-brand/10 ring-2 ring-inset ring-brand" : ""}`}
              >
                <div className="flex items-center justify-between">
                  <span className={`flex size-6 items-center justify-center rounded-full text-xs ${day === today ? "bg-brand font-semibold text-white" : ""}`}>
                    {Number(day.slice(8))}
                  </span>
                  {!past && (
                    <Link href={newPostHref + day} title="Nova publicação neste dia"
                      className="rounded-full px-1.5 text-sm leading-5 text-black/40 opacity-0 hover:bg-black/5 hover:text-brand group-hover:opacity-100 focus:opacity-100">+</Link>
                  )}
                </div>
                {visible.map((e) => (
                  <EventChip key={e.id} event={e} big={view === "semana"}
                    onOpen={() => setOpenId(e.id)}
                    onDragStart={() => { setDragging(e.id); setError(null); }}
                    onDragEnd={() => { setDragging(null); setOver(null); }} />
                ))}
                {list.length > visible.length && (
                  <Link href={weekHref[day]} className="px-1 text-xs font-medium text-black/60 hover:text-brand">
                    +{list.length - visible.length} mais
                  </Link>
                )}
              </div>
            );
          })}
        </div>
      </div>
      {open && <EventDetails event={open} back={back} onClose={() => setOpenId(null)} />}
    </div>
  );
}

function EventChip({ event, big, onOpen, onDragStart, onDragEnd }: {
  event: CalendarEvent; big: boolean; onOpen: () => void; onDragStart: () => void; onDragEnd: () => void;
}) {
  const s = STATUS_STYLE[event.status];
  const platforms = [...new Set(event.targets.map((t) => t.platform))];
  return (
    <button
      type="button"
      draggable={event.canReschedule}
      onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", event.id); onDragStart(); }}
      onDragEnd={onDragEnd}
      onClick={onOpen}
      title={`${s.label} · ${event.company.name}`}
      data-status={event.status}
      className={`w-full rounded-md border border-l-4 border-black/10 bg-white px-1.5 py-1 text-left text-xs shadow-sm hover:border-black/25 ${s.bar}
        ${event.canReschedule ? "cursor-grab active:cursor-grabbing" : "cursor-pointer"}`}
    >
      <span className="flex items-center gap-1">
        <span className="font-semibold">{event.time}</span>
        <span className="flex gap-0.5">
          {platforms.map((p) => (
            <span key={p} className={`rounded px-1 text-[10px] font-semibold ${PLATFORM_COLOR[p]}`}>{PLATFORM_SHORT[p]}</span>
          ))}
        </span>
      </span>
      <span className={`mt-0.5 block text-black/70 ${big ? "line-clamp-3" : "truncate"}`}>{event.caption}</span>
      {big && <span className="mt-0.5 block truncate text-[10px] text-black/45">{event.company.name}</span>}
    </button>
  );
}

function EventDetails({ event, back, onClose }: { event: CalendarEvent; back: string; onClose: () => void }) {
  const s = STATUS_STYLE[event.status];
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Detalhes da publicação"
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${s.badge}`}>{s.label}</span>
            <p className="mt-2 text-sm font-semibold">{formatDateTime(new Date(event.scheduledAt))}</p>
            <p className="text-xs text-black/50">{event.company.name} · {event.media.kind === "VIDEO" ? "Vídeo" : "Foto"}</p>
          </div>
          <button onClick={onClose} aria-label="Fechar" className="rounded-full px-2 text-xl leading-none text-black/50 hover:text-ink">×</button>
        </div>

        {event.media.url && (event.media.kind === "VIDEO"
          ? <video src={event.media.url} controls className="mt-4 max-h-64 w-full rounded-lg bg-black" />
          // eslint-disable-next-line @next/next/no-img-element
          : <img src={event.media.url} alt="" className="mt-4 max-h-64 w-full rounded-lg object-contain bg-paper" />)}

        <p className="mt-4 whitespace-pre-line text-sm text-black/80">{event.caption}</p>

        <ul className="mt-4 divide-y divide-black/5 rounded-xl border border-black/10">
          {event.targets.map((t) => (
            <li key={t.id} className="p-3 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${PLATFORM_COLOR[t.platform]}`}>
                  {PLATFORM_LABEL[t.platform]} · {t.accountName}
                </span>
                <span className={`text-xs font-medium ${TARGET_STATUS[t.status].cls}`}>
                  {TARGET_STATUS[t.status].label}
                  {t.publishedAt ? ` · ${formatDateTime(new Date(t.publishedAt))}` : ""}
                </span>
              </div>
              {t.caption && <p className="mt-1 text-xs text-black/60">Legenda própria: {t.caption}</p>}
              {t.error && <p className="mt-1 rounded bg-red-50 p-1.5 text-xs text-red-800">{t.error}</p>}
              {t.url && <a href={t.url} target="_blank" rel="noreferrer" className="mt-1 inline-block text-xs font-medium text-brand">Ver post ↗</a>}
            </li>
          ))}
        </ul>

        <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
          {event.canReschedule && (
            <form action={rescheduleAction} className="mr-auto flex items-center gap-1.5">
              <input type="hidden" name="postId" value={event.id} />
              <input type="hidden" name="back" value={back} />
              <LocalDateTimeInput name="scheduledAt" defaultValue={event.scheduledAt} required
                className="rounded-lg border border-black/15 px-2 py-1 text-xs outline-none focus:border-brand" />
              <button className={btn}>Reagendar</button>
            </form>
          )}
          {event.canRetry && (
            <form action={retryAction}>
              <input type="hidden" name="postId" value={event.id} />
              <input type="hidden" name="back" value={back} />
              <button className="rounded-xl bg-brand font-semibold px-4 py-1.5 text-xs font-medium text-white hover:bg-brand-dark">Tentar de novo</button>
            </form>
          )}
          {event.canCancel && (
            <form action={cancelAction}>
              <input type="hidden" name="postId" value={event.id} />
              <input type="hidden" name="back" value={back} />
              <button className={`${btn} hover:border-red-600 hover:text-red-700`}>{event.status === "agendada" ? "Cancelar" : "Descartar"}</button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
