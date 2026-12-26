// Insights: monta os números da tela a partir do que o worker coletou.
import type { Platform } from "@/generated/prisma/enums";
import { db } from "../db";
import { APP_TIMEZONE } from "../format";
import { insightsCoverage } from "./networks";
import { todayBR } from "./collect";

export const PERIODS = [7, 30, 90] as const;
export type Period = (typeof PERIODS)[number];
export const parsePeriod = (v?: string): Period => (PERIODS.includes(Number(v) as Period) ? (Number(v) as Period) : 30);

export type MetricRow = { views: number | null; reach: number | null; likes: number | null; comments: number | null;
  shares: number | null; saves: number | null; clicks: number | null };
export type PostRow = {
  id: string; postId?: string; platform: Platform; accountName: string; caption: string; url: string | null; publishedAt: Date;
  metrics: MetricRow | null;
};
export type SnapshotRow = { socialAccountId: string; platform: Platform; date: Date; followers: number | null };

export const interactions = (m: MetricRow | null) => (m ? (m.likes ?? 0) + (m.comments ?? 0) + (m.shares ?? 0) + (m.saves ?? 0) : 0);
const dayKey = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: APP_TIMEZONE });
const isoDay = (d: Date) => d.toISOString().slice(0, 10); // colunas DATE já estão no dia de Brasília

// Lista dos dias do período (AAAA-MM-DD), do mais antigo até hoje.
export function periodDays(period: number, now = new Date()) {
  const today = todayBR(now).getTime();
  return Array.from({ length: period }, (_, i) => isoDay(new Date(today - (period - 1 - i) * 86_400_000)));
}

// Seguidores por dia somando as contas; dia sem foto repete o último número conhecido da conta.
export function followersSeries(snaps: SnapshotRow[], days: string[]) {
  const byAccount = new Map<string, Map<string, number>>();
  for (const s of snaps) {
    if (s.followers == null) continue;
    if (!byAccount.has(s.socialAccountId)) byAccount.set(s.socialAccountId, new Map());
    byAccount.get(s.socialAccountId)!.set(isoDay(s.date), s.followers);
  }
  const sorted = [...byAccount.values()].map((m) => [...m.entries()].sort(([a], [b]) => a.localeCompare(b)));
  const pos = sorted.map(() => -1);
  return days.map((day) => {
    let total = 0, any = false;
    sorted.forEach((entries, i) => {
      while (pos[i] + 1 < entries.length && entries[pos[i] + 1][0] <= day) pos[i]++;
      if (pos[i] >= 0) { total += entries[pos[i]][1]; any = true; }
    });
    return { day, value: any ? total : null };
  });
}

// Melhor horário: média de interações por dia da semana e faixa de 3 horas (no fuso de Brasília).
const WEEKDAYS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
// Dia da semana (0 = domingo) e início da faixa de 3 horas, em Brasília.
function weekSlot(d: Date) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: APP_TIMEZONE, weekday: "short", hour: "numeric", hour12: false }).formatToParts(d);
  return {
    wd: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(parts.find((x) => x.type === "weekday")!.value),
    h: Math.floor((Number(parts.find((x) => x.type === "hour")!.value) % 24) / 3) * 3,
  };
}
export function bestTime(posts: PostRow[], minPosts = 5) {
  const withData = posts.filter((p) => p.metrics);
  if (withData.length < minPosts) return null;
  const buckets = new Map<string, { sum: number; n: number; wd: number; h: number }>();
  for (const p of withData) {
    const { wd, h } = weekSlot(p.publishedAt);
    const key = `${wd}-${h}`;
    const b = buckets.get(key) ?? { sum: 0, n: 0, wd, h };
    b.sum += interactions(p.metrics);
    b.n++;
    buckets.set(key, b);
  }
  // Faixas com 2 posts ou mais valem mais que um post isolado que foi bem.
  const all = [...buckets.values()];
  const solid = all.filter((b) => b.n >= 2);
  const best = (solid.length ? solid : all).sort((a, b) => b.sum / b.n - a.sum / a.n || b.n - a.n)[0];
  return { weekday: WEEKDAYS[best.wd], from: best.h, to: best.h + 3, avg: Math.round(best.sum / best.n), posts: best.n };
}

// ---------- Mapa de calor da semana ----------
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0]; // segunda a domingo
export const HOUR_SLOTS = [0, 3, 6, 9, 12, 15, 18, 21];
const MIN_POSTS = 5; // com menos posts que isso não dá para comparar dias
const MIN_DAYS = 3; // dias de cada lado nas comparações "com x sem"

// A rede já respondeu com algum número de interação deste post?
const hasNumbers = (m: MetricRow | null) => m != null && [m.likes, m.comments, m.shares, m.saves].some((v) => v != null);

export type WeekCell = { posts: number; measured: number; avg: number | null };
class Tally {
  posts = 0; measured = 0; sum = 0; views = 0; viewInter = 0;
  add(p: PostRow) {
    this.posts++;
    if (!hasNumbers(p.metrics)) return;
    const n = interactions(p.metrics);
    this.measured++;
    this.sum += n;
    if (p.metrics!.views) { this.views += p.metrics!.views; this.viewInter += n; }
  }
  get avg() { return this.measured ? this.sum / this.measured : null; }
  cell(): WeekCell { return { posts: this.posts, measured: this.measured, avg: this.avg }; }
}

// Seguidores ganhos em cada dia: só conta a conta que tem foto no dia e na véspera, e só dias
// fechados (hoje ainda está em andamento).
export function followerGains(snaps: SnapshotRow[], days: string[], now = new Date()) {
  const byAccount = new Map<string, Map<string, number>>();
  for (const s of snaps) {
    if (s.followers == null) continue;
    if (!byAccount.has(s.socialAccountId)) byAccount.set(s.socialAccountId, new Map());
    byAccount.get(s.socialAccountId)!.set(isoDay(s.date), s.followers);
  }
  const today = isoDay(todayBR(now));
  const gains = new Map<string, number>();
  for (const day of days) {
    if (day >= today) continue;
    const eve = isoDay(new Date(new Date(`${day}T00:00:00Z`).getTime() - 86_400_000));
    for (const m of byAccount.values()) {
      const a = m.get(eve), b = m.get(day);
      if (a != null && b != null) gains.set(day, (gains.get(day) ?? 0) + b - a);
    }
  }
  return gains;
}

const mean = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null);

export function weekMap(posts: PostRow[], snaps: SnapshotRow[], days: string[], now = new Date()) {
  const byDay = Array.from({ length: 7 }, () => new Tally());
  const bySlot = new Map<string, Tally>();
  const byDate = new Map<string, { ids: Set<string>; tally: Tally }>();
  for (const p of posts) {
    const { wd, h } = weekSlot(p.publishedAt);
    byDay[wd].add(p);
    const slot = `${wd}-${h}`;
    if (!bySlot.has(slot)) bySlot.set(slot, new Tally());
    bySlot.get(slot)!.add(p);
    const date = dayKey(p.publishedAt);
    if (!byDate.has(date)) byDate.set(date, { ids: new Set(), tally: new Tally() });
    const d = byDate.get(date)!;
    d.ids.add(p.postId ?? p.id); // o mesmo post em várias redes é uma publicação só no dia
    d.tally.add(p);
  }

  const gains = followerGains(snaps, days, now);
  const weekdayOf = (iso: string) => new Date(`${iso}T00:00:00Z`).getUTCDay();
  const gainOf = (wd: number) => mean([...gains].filter(([d]) => weekdayOf(d) === wd).map(([, g]) => g));

  const weekdays = WEEK_ORDER.map((wd) => {
    const t = byDay[wd];
    return { wd, name: WEEKDAYS[wd], ...t.cell(), rate: t.views ? t.viewInter / t.views : null, followersPerDay: gainOf(wd) };
  });
  const slots = HOUR_SLOTS.map((from) => ({
    from, cells: WEEK_ORDER.map((wd) => bySlot.get(`${wd}-${from}`)?.cell() ?? { posts: 0, measured: 0, avg: null }),
  }));

  // Dia que mais publica x dia de melhor média (dias com 2 posts ou mais valem mais que um post isolado).
  const measured = weekdays.reduce((s, d) => s + d.measured, 0);
  const withAvg = weekdays.filter((d) => d.avg != null);
  let dayPair: { busiest: typeof weekdays; best: (typeof weekdays)[number] } | null = null;
  if (measured >= MIN_POSTS && withAvg.length >= 2) {
    const solid = withAvg.filter((d) => d.measured >= 2);
    const best = [...(solid.length ? solid : withAvg)].sort((a, b) => b.avg! - a.avg! || b.measured - a.measured)[0];
    const top = Math.max(...weekdays.map((d) => d.posts));
    if (best.avg! > 0) dayPair = { busiest: weekdays.filter((d) => d.posts === top), best };
  }

  // Crescimento da página nos dias com e sem publicação.
  const on = [...gains].filter(([d]) => byDate.has(d)).map(([, g]) => g);
  const off = [...gains].filter(([d]) => !byDate.has(d)).map(([, g]) => g);
  const followers = on.length >= MIN_DAYS && off.length >= MIN_DAYS
    ? { withPosts: mean(on)!, withoutPosts: mean(off)!, daysWith: on.length, daysWithout: off.length } : null;

  // Interações por post nos dias com uma só publicação x dias com duas ou mais.
  const dates = [...byDate.values()].filter((d) => d.tally.measured > 0);
  const avgOf = (list: typeof dates) => list.reduce((s, d) => s + d.tally.sum, 0) / list.reduce((s, d) => s + d.tally.measured, 0);
  const single = dates.filter((d) => d.ids.size === 1), several = dates.filter((d) => d.ids.size > 1);
  const volume = single.length >= MIN_DAYS && several.length >= MIN_DAYS
    ? { single: avgOf(single), several: avgOf(several), daysSingle: single.length, daysSeveral: several.length } : null;

  return { weekdays, slots, parallels: { days: dayPair, followers, volume }, unmeasured: posts.length - measured };
}

export function summarize(posts: PostRow[], snaps: SnapshotRow[], days: string[]) {
  const followers = followersSeries(snaps, days);
  const known = followers.filter((f) => f.value != null);
  const first = known[0]?.value ?? null, last = known.at(-1)?.value ?? null;
  const withViews = posts.filter((p) => p.metrics?.views != null);
  const views = withViews.reduce((s, p) => s + (p.metrics!.views ?? 0), 0);
  const inter = posts.reduce((s, p) => s + interactions(p.metrics), 0);
  const interViews = withViews.reduce((s, p) => s + interactions(p.metrics), 0);
  const perDay = new Map(days.map((d) => [d, 0]));
  for (const p of posts) {
    const d = dayKey(p.publishedAt);
    if (perDay.has(d)) perDay.set(d, perDay.get(d)! + interactions(p.metrics));
  }
  const networks = new Map<Platform, { posts: number; views: number | null; interactions: number }>();
  for (const p of posts) {
    const n = networks.get(p.platform) ?? { posts: 0, views: null, interactions: 0 };
    n.posts++;
    if (p.metrics?.views != null) n.views = (n.views ?? 0) + p.metrics.views;
    n.interactions += interactions(p.metrics);
    networks.set(p.platform, n);
  }
  const latestFollowers = new Map<Platform, number>();
  const lastByAccount = new Map<string, SnapshotRow>();
  for (const s of snaps) if (s.followers != null && (!lastByAccount.has(s.socialAccountId) || s.date > lastByAccount.get(s.socialAccountId)!.date)) lastByAccount.set(s.socialAccountId, s);
  for (const s of lastByAccount.values()) latestFollowers.set(s.platform, (latestFollowers.get(s.platform) ?? 0) + s.followers!);
  return {
    followers: last,
    followersDelta: first != null && last != null && known.length > 1 ? last - first : null,
    views: withViews.length ? views : null,
    interactions: inter,
    // Taxa de engajamento: interações ÷ visualizações, só nos posts em que a rede informa visualizações.
    engagementRate: views > 0 ? interViews / views : null,
    published: posts.length,
    followersSeries: followers,
    interactionsSeries: days.map((d) => ({ day: d, value: perDay.get(d)! })),
    networks: [...new Set([...networks.keys(), ...latestFollowers.keys()])].map((platform) => ({
      platform, followers: latestFollowers.get(platform) ?? null, ...(networks.get(platform) ?? { posts: 0, views: null, interactions: 0 }) })),
    topPosts: [...posts].sort((a, b) => interactions(b.metrics) - interactions(a.metrics) || (b.metrics?.views ?? 0) - (a.metrics?.views ?? 0)).slice(0, 5),
    bestTime: bestTime(posts),
  };
}

// exclude: redes deixadas de fora (o MCP não lê dados do YouTube).
export async function insightsReport(companyId: string, period: Period, platform?: Platform, now = new Date(), exclude: Platform[] = []) {
  const days = periodDays(period, now);
  const since = new Date(`${days[0]}T03:00:00Z`); // meia-noite em Brasília
  const accountFilter = { companyId, platform: { ...(platform ? { equals: platform } : {}), notIn: exclude } };
  const [targets, snaps, accounts] = await Promise.all([
    db.postTarget.findMany({
      where: { status: "PUBLISHED", publishedAt: { gte: since }, socialAccount: accountFilter },
      select: { id: true, postId: true, url: true, publishedAt: true, captionOverride: true, metrics: true,
        post: { select: { caption: true } }, socialAccount: { select: { platform: true, name: true } } },
      orderBy: { publishedAt: "desc" },
    }),
    // Um dia antes do período: serve de ponto de partida para a variação de seguidores.
    db.accountMetric.findMany({
      where: { date: { gte: new Date(new Date(`${days[0]}T00:00:00Z`).getTime() - 86_400_000) }, socialAccount: accountFilter },
      select: { socialAccountId: true, date: true, followers: true, socialAccount: { select: { platform: true } } },
      orderBy: { date: "asc" },
    }),
    db.socialAccount.findMany({ where: accountFilter, select: { id: true, platform: true, name: true, insightsAt: true, insightsError: true } }),
  ]);
  const posts: PostRow[] = targets.map((t) => ({
    id: t.id, postId: t.postId, platform: t.socialAccount.platform, accountName: t.socialAccount.name,
    caption: t.captionOverride ?? t.post.caption, url: t.url, publishedAt: t.publishedAt!,
    metrics: t.metrics,
  }));
  const snapRows: SnapshotRow[] = snaps.map((s) => ({ socialAccountId: s.socialAccountId, platform: s.socialAccount.platform, date: s.date, followers: s.followers }));
  const lastUpdate = accounts.map((a) => a.insightsAt).filter(Boolean).sort((a, b) => b!.getTime() - a!.getTime())[0] ?? null;
  return {
    ...summarize(posts, snapRows, days),
    week: weekMap(posts, snapRows, days, now),
    accounts: accounts.map((a) => ({ ...a, coverage: insightsCoverage(a.platform) })),
    lastUpdate,
  };
}
