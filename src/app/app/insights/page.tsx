import Link from "next/link";
import type { Platform } from "@/generated/prisma/enums";
import { Flash } from "@/components/Flash";
import { PlatformFilter } from "@/components/Filters";
import { PlatformIcon } from "@/components/PlatformIcon";
import { BarChart, fmtNum, LineChart } from "@/components/insights/Charts";
import { WeekHeatmap } from "@/components/insights/WeekHeatmap";
import { IconAlert, IconChart, IconClock, IconExternal, IconRetry } from "@/components/site/icons";
import { db } from "@/lib/db";
import { ACTIVE_PLATFORMS } from "@/lib/features";
import { formatDateTime, PLATFORM_LABEL } from "@/lib/format";
import { interactions, insightsReport, parsePeriod, PERIODS } from "@/lib/insights/report";
import { requireActiveCompany } from "@/lib/session";
import { refreshInsightsAction } from "./actions";

export const metadata = { title: "Insights" };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const dash = (n: number | null | undefined) => (n == null ? "—" : fmtNum(n));
const pct = (n: number | null) => (n == null ? "—" : `${(n * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`);
const snippet = (s: string) => (s.length > 90 ? s.slice(0, 90) + "…" : s || "Sem legenda");

export default async function InsightsPage({ searchParams }: PageProps<"/app/insights">) {
  const { company } = await requireActiveCompany();
  const sp = await searchParams;
  const period = parsePeriod(one(sp.periodo));
  const connected = await db.socialAccount.findMany({ where: { companyId: company.id }, select: { platform: true }, distinct: ["platform"] });
  const platforms = ACTIVE_PLATFORMS.filter((p) => connected.some((c) => c.platform === p));
  const platform = platforms.find((p) => p === one(sp.rede));
  const r = await insightsReport(company.id, period, platform);

  const href = (q: { periodo?: number; rede?: Platform }) => {
    const params = new URLSearchParams();
    const per = q.periodo ?? period;
    if (per !== 30) params.set("periodo", String(per));
    const rede = "rede" in q ? q.rede : platform;
    if (rede) params.set("rede", rede);
    const s = params.toString();
    return s ? `/app/insights?${s}` : "/app/insights";
  };

  const pending = [...new Set(r.accounts.filter((a) => a.coverage === "pending").map((a) => a.platform))];
  const basic = [...new Set(r.accounts.filter((a) => a.coverage === "basic").map((a) => a.platform))];
  const problems = r.accounts.filter((a) => a.insightsError && a.coverage !== "pending");

  const tiles = [
    { label: "Seguidores", value: dash(r.followers),
      note: r.followersDelta == null ? "variação aparece após 2 dias de coleta" : `${r.followersDelta >= 0 ? "+" : ""}${fmtNum(r.followersDelta)} no período`,
      good: r.followersDelta == null ? null : r.followersDelta >= 0 },
    { label: "Visualizações", value: dash(r.views), note: "dos posts publicados no período", good: null },
    { label: "Interações", value: fmtNum(r.interactions), note: "curtidas, comentários, compartilhamentos e salvos", good: null },
    { label: "Engajamento", value: pct(r.engagementRate), note: "interações ÷ visualizações", good: null },
  ];

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-brand">{company.name}</p>
          <h1 className="flex items-center gap-2 text-3xl font-black tracking-tight"><IconChart className="size-7 text-brand" /> Insights</h1>
          <p className="mt-1 text-black/60">
            Como suas publicações estão indo em cada rede.
            {r.lastUpdate ? <> Atualizado em {formatDateTime(r.lastUpdate)}.</> : " Os números aparecem algumas horas depois de conectar as contas."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-full bg-white p-1 ring-1 ring-black/10" role="group" aria-label="Período">
            {PERIODS.map((p) => (
              <Link key={p} href={href({ periodo: p })} aria-current={p === period ? "true" : undefined}
                className={`rounded-full px-3.5 py-1.5 text-sm font-semibold ${p === period ? "bg-ink text-white" : "hover:text-brand"}`}>
                {p} dias
              </Link>
            ))}
          </div>
          <form action={refreshInsightsAction}>
            <input type="hidden" name="periodo" value={period === 30 ? "" : String(period)} />
            <input type="hidden" name="rede" value={platform ?? ""} />
            <button className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-sm font-semibold ring-1 ring-black/10 hover:text-brand hover:ring-brand">
              <IconRetry /> Atualizar agora
            </button>
          </form>
        </div>
      </header>

      <Flash ok={sp.ok} erro={sp.erro} />

      {platforms.length > 1 && <PlatformFilter platforms={platforms} active={platform} hrefFor={(p) => href({ rede: p })} />}

      {platforms.length === 0 ? (
        <section className="rounded-2xl border border-black/10 bg-white p-8 text-center">
          <p className="text-black/65">Conecte as redes desta empresa para ver seguidores, visualizações e interações.</p>
          <Link href="/app/contas" className="cta mt-3 inline-block rounded-xl bg-brand px-5 py-2.5 font-bold text-white hover:bg-brand-dark">Conectar rede</Link>
        </section>
      ) : (
        <>
          {/* Números do período */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {tiles.map((t) => (
              <div key={t.label} className="rounded-2xl border border-black/10 bg-white p-5">
                <p className="text-sm font-semibold text-black/65">{t.label}</p>
                <p className="mt-1 text-3xl font-black">{t.value}</p>
                <p className={`mt-1 text-[13px] font-semibold ${t.good === true ? "text-[#14915A]" : t.good === false ? "text-[#B42318]" : "text-black/50"}`}>{t.note}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <section className="rounded-2xl border border-black/10 bg-white p-5">
              <h2 className="text-lg font-extrabold">Seguidores</h2>
              <p className="mb-3 text-[13px] text-black/55">Soma das contas{platform ? ` do ${PLATFORM_LABEL[platform]}` : ""}, dia a dia.</p>
              <LineChart points={r.followersSeries} unit="seguidores" label="Seguidores por dia" />
            </section>
            <section className="rounded-2xl border border-black/10 bg-white p-5">
              <h2 className="text-lg font-extrabold">Interações por dia de publicação</h2>
              <p className="mb-3 text-[13px] text-black/55">{fmtNum(r.published)} {r.published === 1 ? "post publicado" : "posts publicados"} no período.</p>
              <BarChart points={r.interactionsSeries} unit="interações" label="Interações por dia de publicação" />
            </section>
          </div>

          <WeekHeatmap week={r.week} mixed={!platform && r.networks.filter((n) => n.posts > 0).length > 1} />

          <div className="flex flex-wrap gap-5">
            {/* Melhores posts */}
            <section className="min-w-0 flex-[2_1_460px] rounded-2xl border border-black/10 bg-white p-5">
              <h2 className="text-lg font-extrabold">Posts com mais interações</h2>
              {r.topPosts.length === 0 ? (
                <p className="mt-3 rounded-xl bg-paper p-5 text-center text-sm text-black/60">Nenhum post publicado no período.</p>
              ) : (
                <div className="mt-2 overflow-x-auto">
                  <table className="w-full min-w-[520px] text-sm">
                    <thead>
                      <tr className="text-left text-xs text-black/50">
                        <th className="py-2 font-semibold">Post</th>
                        <th className="py-2 text-right font-semibold">Visualizações</th>
                        <th className="py-2 text-right font-semibold">Curtidas</th>
                        <th className="py-2 text-right font-semibold">Comentários</th>
                        <th className="py-2 text-right font-semibold">Interações</th>
                      </tr>
                    </thead>
                    <tbody>
                      {r.topPosts.map((p) => (
                        <tr key={p.id} className="border-t border-black/6">
                          <td className="py-2.5 pr-3">
                            <span className="flex items-center gap-2.5">
                              <PlatformIcon platform={p.platform} size="sm" className="flex-none rounded-full" />
                              <span className="min-w-0">
                                <span className="block truncate font-medium">{snippet(p.caption)}</span>
                                <span className="flex items-center gap-1.5 text-xs text-black/50">
                                  {formatDateTime(p.publishedAt)}
                                  {p.url && <a href={p.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 font-semibold hover:text-brand">ver <IconExternal className="size-3" /></a>}
                                </span>
                              </span>
                            </span>
                          </td>
                          <td className="py-2.5 text-right tabular-nums">{dash(p.metrics?.views)}</td>
                          <td className="py-2.5 text-right tabular-nums">{dash(p.metrics?.likes)}</td>
                          <td className="py-2.5 text-right tabular-nums">{dash(p.metrics?.comments)}</td>
                          <td className="py-2.5 text-right font-bold tabular-nums">{p.metrics ? fmtNum(interactions(p.metrics)) : "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <div className="flex min-w-0 flex-[1_1_260px] flex-col gap-5">
              {/* Melhor horário */}
              <section className="rounded-2xl bg-brand-soft p-5">
                <h2 className="flex items-center gap-2 text-lg font-extrabold"><IconClock className="size-5 text-brand" /> Melhor horário</h2>
                {r.bestTime ? (
                  <p className="mt-2 text-[15px]">
                    Seus posts de <strong>{r.bestTime.weekday}</strong> entre <strong>{r.bestTime.from}h e {r.bestTime.to}h</strong> têm a maior média:{" "}
                    {fmtNum(r.bestTime.avg)} interações ({r.bestTime.posts} {r.bestTime.posts === 1 ? "post" : "posts"}).
                  </p>
                ) : (
                  <p className="mt-2 text-sm text-black/65">Publique pelo menos 5 posts no período para descobrir quando seu público mais interage.</p>
                )}
              </section>

              {/* Por rede */}
              <section className="rounded-2xl border border-black/10 bg-white p-5">
                <h2 className="text-lg font-extrabold">Por rede</h2>
                <ul className="mt-2">
                  {r.networks.map((n) => (
                    <li key={n.platform} className="flex items-center gap-3 border-t border-black/6 py-2.5 first:border-t-0">
                      <PlatformIcon platform={n.platform} size="md" />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold">{PLATFORM_LABEL[n.platform]}</span>
                        <span className="block text-xs text-black/55">{dash(n.followers)} seguidores · {n.posts} {n.posts === 1 ? "post" : "posts"}</span>
                      </span>
                      <span className="text-right text-xs text-black/55">
                        <strong className="block text-sm text-ink">{fmtNum(n.interactions)}</strong> interações
                      </span>
                    </li>
                  ))}
                  {r.networks.length === 0 && <li className="py-2 text-sm text-black/55">Sem dados no período.</li>}
                </ul>
              </section>
            </div>
          </div>

          {/* Avisos: o que cada rede ainda não mostra */}
          {(pending.length > 0 || basic.length > 0 || problems.length > 0) && (
            <section className="space-y-2 rounded-2xl border border-black/10 bg-white p-5 text-sm text-black/70">
              {basic.length > 0 && (
                <p><strong>{basic.map((p) => PLATFORM_LABEL[p]).join(" e ")}:</strong> por enquanto mostramos curtidas, comentários e seguidores. Alcance, visualizações e salvos chegam em breve.</p>
              )}
              {pending.length > 0 && (
                <p><strong>{pending.map((p) => PLATFORM_LABEL[p]).join(" e ")}:</strong> as métricas chegam em breve. Suas publicações continuam saindo normalmente.</p>
              )}
              {problems.map((a) => (
                <p key={a.id} className="flex items-start gap-1.5 text-[#B42318]">
                  <IconAlert className="mt-0.5 size-4 flex-none" />
                  <span><strong>{a.name} ({PLATFORM_LABEL[a.platform]}):</strong> {a.insightsError}</span>
                </p>
              ))}
            </section>
          )}
        </>
      )}
    </div>
  );
}
