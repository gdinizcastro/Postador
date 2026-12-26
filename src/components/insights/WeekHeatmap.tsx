// Mapa de calor da semana: publicações x interações por dia e por horário (tabelas, desenhadas no servidor).
// Uma cor só (a da marca), do claro ao escuro; cada linha ou tabela tem a própria escala.
import { Fragment, type ReactNode } from "react";
import type { weekMap } from "@/lib/insights/report";
import { fmtNum } from "./Charts";

type Week = ReturnType<typeof weekMap>;

const SHADES = ["bg-[#dceaff] text-ink", "bg-[#b0d0ff] text-ink", "bg-[#78b0ff] text-ink", "bg-brand text-white", "bg-[#0748a3] text-white"];
const EMPTY = "bg-paper text-black/55";
const shade = (v: number | null, max: number) =>
  v == null || v <= 0 || max <= 0 ? EMPTY : SHADES[Math.min(SHADES.length - 1, Math.ceil((v / max) * SHADES.length) - 1)];

const dec = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: Math.abs(n) < 10 ? 1 : 0 });
const signed = (n: number) => `${n > 0 ? "+" : ""}${dec(n)}`;
const pct = (n: number) => `${(n * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
const posts = (n: number) => `${fmtNum(n)} ${n === 1 ? "post" : "posts"}`;
const inDays = (n: number) => `${n} ${n === 1 ? "dia" : "dias"}`;
const short = (name: string) => name[0].toUpperCase() + name.slice(1, 3);
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const onDay = (name: string) => `${name === "sábado" || name === "domingo" ? "no" : "na"} ${name}`;
// Diferença pequena demais para apontar um vencedor.
const similar = (a: number, b: number) => Math.abs(a - b) <= 0.1 * Math.max(Math.abs(a), Math.abs(b));

function DayHead({ week }: { week: Week }) {
  return (
    <>
      {week.weekdays.map((d) => (
        <th key={d.wd} scope="col" className="pb-1 text-center text-xs font-semibold text-black/60"><abbr title={d.name} className="no-underline">{short(d.name)}</abbr></th>
      ))}
    </>
  );
}

function DayTable({ week }: { week: Week }) {
  const rows = [
    { label: "Publicações", unit: "no período", value: (d: Week["weekdays"][number]) => d.posts as number | null, fmt: fmtNum, tip: "publicações" },
    { label: "Interações", unit: "média por post", value: (d: Week["weekdays"][number]) => d.avg, fmt: dec, tip: "interações por post, em média" },
    { label: "Engajamento", unit: "interações ÷ visualizações", value: (d: Week["weekdays"][number]) => d.rate, fmt: pct, tip: "de engajamento" },
    { label: "Seguidores", unit: "ganho médio no dia", value: (d: Week["weekdays"][number]) => d.followersPerDay, fmt: signed, tip: "seguidores por dia, em média" },
  ].filter((r, i) => i < 2 || week.weekdays.some((d) => r.value(d) != null));
  return (
    <div>
      <table className="w-full table-fixed border-separate border-spacing-[3px] text-xs sm:text-sm">
        <caption className="sr-only">Publicações e engajamento por dia da semana</caption>
        <thead><tr><td className="hidden w-[132px] sm:table-cell" /><DayHead week={week} /></tr></thead>
        <tbody>
          {rows.map((r) => {
            const max = Math.max(0, ...week.weekdays.map((d) => r.value(d) ?? 0));
            return (
              <Fragment key={r.label}>
              {/* No celular o nome da linha fica em cima, para os 7 dias caberem na tela. */}
              <tr className="sm:hidden">
                <th scope="rowgroup" colSpan={7} className="pt-1.5 text-left text-sm font-semibold">
                  {r.label} <span className="text-[11px] font-normal text-black/55">{r.unit}</span>
                </th>
              </tr>
              <tr>
                <th scope="row" className="hidden pr-2 text-left align-middle font-semibold sm:table-cell">
                  {r.label}<span className="block text-[11px] font-normal leading-tight text-black/55">{r.unit}</span>
                </th>
                {week.weekdays.map((d) => {
                  const v = r.value(d);
                  return (
                    <td key={d.wd} title={`${cap(d.name)}: ${v == null ? "sem dado" : `${r.fmt(v)} ${r.tip}`}`}
                      className={`h-10 rounded-lg sm:h-12 text-center font-bold tabular-nums ${shade(v, max)}`}>
                      {v == null ? "—" : r.fmt(v)}
                    </td>
                  );
                })}
              </tr>
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function HourTable({ week, metric, title, note }: { week: Week; metric: "posts" | "avg"; title: string; note: string }) {
  const max = Math.max(0, ...week.slots.flatMap((s) => s.cells.map((c) => c[metric] ?? 0)));
  return (
    <div className="min-w-0">
      <h3 className="font-bold">{title}</h3>
      <p className="mb-2 text-[13px] text-black/55">{note}</p>
      <table className="w-full table-fixed border-separate border-spacing-[2px] text-xs">
        <caption className="sr-only">{title} por dia da semana e horário</caption>
        <thead><tr><td className="w-[52px]" /><DayHead week={week} /></tr></thead>
        <tbody>
          {week.slots.map((s) => {
            const range = `${s.from}h–${s.from + 3}h`;
            return (
              <tr key={s.from}>
                <th scope="row" className="whitespace-nowrap pr-1 text-left font-normal text-black/60">{range}</th>
                {s.cells.map((c, i) => {
                  const v = c[metric];
                  const text = c.posts === 0 ? "nenhuma publicação"
                    : `${posts(c.posts)}, ${c.avg == null ? "ainda sem números da rede" : `média de ${dec(c.avg)} interações`}`;
                  return (
                    <td key={i} title={`${cap(week.weekdays[i].name)}, ${range}: ${text}`}
                      className={`h-7 rounded text-center font-semibold tabular-nums ${shade(v, max)}`}>
                      {c.posts === 0 ? <span className="sr-only">0</span> : v == null ? "—" : metric === "posts" ? fmtNum(v) : dec(v)}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Parallels({ week }: { week: Week }) {
  const { days, followers, volume } = week.parallels;
  const items: { title: string; body: ReactNode }[] = [];
  if (days) {
    const { busiest, best } = days;
    const avg = <>{dec(best.avg!)} interações por post</>;
    const isBusiest = busiest.some((d) => d.wd === best.wd);
    items.push({
      title: "Dia que você mais publica × dia que mais rende",
      body: busiest.length > 2 ? <>Suas publicações estão bem espalhadas na semana. O dia de melhor média é <strong>{best.name}</strong>, com {avg}.</>
        : isBusiest ? <><strong>{cap(best.name)}</strong> está entre os dias em que você mais publica ({posts(best.posts)}) e também tem a melhor média: {avg}.</>
        : <>Você publica mais <strong>{busiest.map((d) => onDay(d.name)).join(" e ")}</strong> ({posts(busiest[0].posts)}{busiest.length > 1 ? " cada" : ""}
          {busiest.length === 1 && busiest[0].avg != null ? `, média de ${dec(busiest[0].avg)}` : ""}), mas o dia que mais rende é <strong>{best.name}</strong>: {avg}.</>,
    });
  }
  if (followers) items.push({
    title: "Dias com publicação × dias sem",
    body: <>Nos {inDays(followers.daysWith)} com publicação, a variação média foi de <strong>{signed(followers.withPosts)}</strong> seguidores por dia.
      Nos {inDays(followers.daysWithout)} sem publicação, <strong>{signed(followers.withoutPosts)}</strong>.</>,
  });
  if (volume) items.push({
    title: "Um post no dia × vários no mesmo dia",
    body: similar(volume.single, volume.several)
      ? <>A média por post é parecida: <strong>{dec(volume.single)}</strong> interações com um post no dia e <strong>{dec(volume.several)}</strong> com dois ou mais.</>
      : <>Cada post rende mais nos dias com <strong>{volume.single > volume.several ? "um post só" : "dois ou mais posts"}</strong>:
        média de {dec(Math.max(volume.single, volume.several))} interações, contra {dec(Math.min(volume.single, volume.several))}.</>,
  });
  if (!items.length) return (
    <p className="rounded-xl bg-paper p-4 text-sm text-black/65">As comparações aparecem com pelo menos 5 posts com números, em dias diferentes da semana. Um período maior ajuda.</p>
  );
  return (
    <ul className="grid gap-3 lg:grid-flow-col lg:auto-cols-fr">
      {items.map((i) => (
        <li key={i.title} className="rounded-xl bg-brand-soft p-4 text-sm">
          <p className="mb-1 font-bold">{i.title}</p>
          <p className="text-black/75">{i.body}</p>
        </li>
      ))}
    </ul>
  );
}

export function WeekHeatmap({ week, mixed }: { week: Week; mixed: boolean }) {
  const total = week.weekdays.reduce((s, d) => s + d.posts, 0);
  return (
    <section className="space-y-5 rounded-2xl border border-black/10 bg-white p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold">Mapa de calor da semana</h2>
          <p className="text-[13px] text-black/55">Em quais dias você mais publica e em quais o público mais interage. Horário de Brasília.</p>
        </div>
        {total > 0 && (
          <p className="flex items-center gap-1.5 text-xs text-black/60" aria-hidden="true">
            menos {SHADES.map((s) => <span key={s} className={`size-4 rounded ${s}`} />)} mais
          </p>
        )}
      </div>
      {total === 0 ? (
        <p className="rounded-xl bg-paper p-5 text-center text-sm text-black/60">Nenhum post publicado no período.</p>
      ) : (
        <>
          <DayTable week={week} />
          <Parallels week={week} />
          <div className="grid gap-6 lg:grid-cols-2">
            <HourTable week={week} metric="posts" title="Quando você publica" note="Número de publicações em cada horário." />
            <HourTable week={week} metric="avg" title="Quais horários rendem mais" note="Média de interações dos posts publicados em cada horário." />
          </div>
          <p className="text-xs text-black/55">
            Cada linha e cada mapa têm a própria escala de cor. O mesmo post em duas redes conta como duas publicações.
            {week.unmeasured > 0 && ` ${posts(week.unmeasured)} ainda sem números da rede ${week.unmeasured === 1 ? "entra" : "entram"} só na contagem de publicações.`}
            {mixed && " As redes têm públicos de tamanhos diferentes: para uma comparação mais justa, filtre por uma rede."}
          </p>
        </>
      )}
    </section>
  );
}
