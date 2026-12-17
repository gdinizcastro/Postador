import Link from "next/link";
import { CalendarBoard } from "@/components/calendar/CalendarBoard";
import { Flash } from "@/components/Flash";
import type { Platform } from "@/generated/prisma/client";
import { calendarRange, dayKeyOf, isDayKey, listCalendarEvents, rangeTitle, type CalendarView } from "@/lib/calendar";
import { db } from "@/lib/db";
import { PLATFORM_LABEL } from "@/lib/format";
import { getActiveCompany, requireWorkspace } from "@/lib/session";
import { ACTIVE_PLATFORMS } from "@/lib/features";

export const metadata = { title: "Calendário" };

const PLATFORMS: Platform[] = ACTIVE_PLATFORMS;
const pill = (on: boolean) =>
  `rounded-full px-3 py-1 text-sm ${on ? "bg-ink text-white" : "border border-black/15 hover:border-brand hover:text-brand"}`;

export default async function CalendarioPage({ searchParams }: PageProps<"/app/calendario">) {
  const { workspace } = await requireWorkspace();
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

  const today = dayKeyOf(new Date());
  const view: CalendarView = one(sp.visao) === "semana" ? "semana" : "mes";
  const dataParam = one(sp.data);
  const anchor = isDayKey(dataParam) ? dataParam : today;
  const range = calendarRange(view, anchor);

  // Mesmo comportamento do painel de publicações: sem filtro, usa a empresa do seletor do topo.
  const companyParam = one(sp.empresa) || (await getActiveCompany(workspace.id))?.id;
  const platform = PLATFORMS.find((p) => p === one(sp.rede));
  const companies = await db.company.findMany({ where: { workspaceId: workspace.id }, orderBy: { name: "asc" } });
  const company = companies.find((c) => c.id === companyParam);

  const events = await listCalendarEvents(workspace.id, {
    from: range.from, to: range.to, companyId: company?.id, platform,
  });

  const href = (over: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const merged = { visao: view, data: anchor, empresa: company?.id ?? "todas", rede: platform, ...over };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    return `/app/calendario?${p}`;
  };

  const counts = {
    agendada: events.filter((e) => e.status === "agendada" || e.status === "publicando").length,
    publicada: events.filter((e) => e.status === "publicada").length,
    erro: events.filter((e) => e.status === "erro" || e.status === "parcial").length,
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Calendário</h1>
        <div className="flex items-center gap-2">
          <Link href={`/app/publicacoes${company ? `?empresa=${company.id}` : ""}`} className="rounded-full border border-black/15 px-4 py-2 text-sm font-medium hover:border-brand">
            Ver em lista
          </Link>
          <Link href={`/app/publicacoes/nova${company ? `?empresa=${company.id}` : ""}`}
            className="rounded-xl bg-brand font-semibold px-5 py-2 text-sm font-medium text-white hover:bg-brand-dark">
            Nova publicação
          </Link>
        </div>
      </div>

      <Flash ok={sp.ok} erro={sp.erro} />

      <div className="mt-6 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-black/60">Empresa:</span>
        <Link href={href({ empresa: "todas" })} className={!company ? "font-semibold text-brand" : "hover:text-brand"}>Todas</Link>
        {companies.map((c) => (
          <Link key={c.id} href={href({ empresa: c.id })} className={company?.id === c.id ? "font-semibold text-brand" : "hover:text-brand"}>{c.name}</Link>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-black/60">Rede:</span>
        <Link href={href({ rede: undefined })} className={!platform ? "font-semibold text-brand" : "hover:text-brand"}>Todas</Link>
        {PLATFORMS.map((p) => (
          <Link key={p} href={href({ rede: p })} className={platform === p ? "font-semibold text-brand" : "hover:text-brand"}>{PLATFORM_LABEL[p]}</Link>
        ))}
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Link href={href({ data: range.prev })} aria-label="Anterior" className="rounded-full border border-black/15 px-3 py-1 hover:border-brand">‹</Link>
          <Link href={href({ data: today })} className="rounded-full border border-black/15 px-3 py-1 text-sm hover:border-brand">Hoje</Link>
          <Link href={href({ data: range.next })} aria-label="Próximo" className="rounded-full border border-black/15 px-3 py-1 hover:border-brand">›</Link>
          <h2 className="ml-2 text-lg font-semibold">{rangeTitle(range)}</h2>
        </div>
        <div className="flex items-center gap-3">
          <p className="hidden text-xs text-black/60 md:block">
            <span className="mr-1 inline-block size-2 rounded-full bg-sky-500" />{counts.agendada} agendadas
            <span className="ml-3 mr-1 inline-block size-2 rounded-full bg-emerald-500" />{counts.publicada} publicadas
            <span className="ml-3 mr-1 inline-block size-2 rounded-full bg-red-500" />{counts.erro} com erro
          </p>
          <div className="flex gap-1">
            <Link href={href({ visao: "semana" })} className={pill(view === "semana")}>Semana</Link>
            <Link href={href({ visao: "mes" })} className={pill(view === "mes")}>Mês</Link>
          </div>
        </div>
      </div>

      <CalendarBoard
        view={view}
        days={range.days}
        month={anchor.slice(0, 7)}
        today={today}
        events={events}
        back={href({})}
        weekHref={Object.fromEntries(range.days.map((d) => [d, href({ visao: "semana", data: d })]))}
        newPostHref={`/app/publicacoes/nova?${company ? `empresa=${company.id}&` : ""}data=`}
      />
      <p className="mt-3 text-xs text-black/50">
        Horários de Brasília. Arraste uma publicação agendada para outro dia para reagendar (o horário é mantido), ou clique para ver detalhes.
      </p>
    </div>
  );
}
