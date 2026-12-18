// Calendário de publicações: contas de datas no fuso do Brasil e consulta dos posts do período.
// As funções de data são puras (testadas sem banco). Um "dia" é sempre YYYY-MM-DD em APP_TIMEZONE,
// porque o servidor roda em UTC e meia-noite em São Paulo não é meia-noite em UTC.
import type { Platform, PostStatus, Prisma } from "@/generated/prisma/client";
import { db } from "./db";
import { APP_TIMEZONE } from "./format";
import { PostError, reschedulePost } from "./posts";

export type CalendarView = "mes" | "semana";
export type DayKey = string; // "2026-12-13"

const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

const partsFmt = new Intl.DateTimeFormat("en-US", {
  timeZone: APP_TIMEZONE, hourCycle: "h23",
  year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
});

// Data/hora "de parede" em São Paulo para um instante.
export function zonedParts(d: Date) {
  const p = Object.fromEntries(partsFmt.formatToParts(d).map((x) => [x.type, x.value]));
  return { year: +p.year, month: +p.month, day: +p.day, hour: +p.hour, minute: +p.minute, second: +p.second };
}

const pad = (n: number) => String(n).padStart(2, "0");
const keyOf = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;

export function dayKeyOf(d: Date): DayKey {
  const p = zonedParts(d);
  return keyOf(p.year, p.month, p.day);
}

export function isDayKey(s: unknown): s is DayKey {
  if (typeof s !== "string") return false;
  const m = DAY_RE.exec(s);
  if (!m) return false;
  const dt = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return dt.getUTCFullYear() === +m[1] && dt.getUTCMonth() === +m[2] - 1 && dt.getUTCDate() === +m[3];
}

function parseKey(key: DayKey) {
  const m = DAY_RE.exec(key);
  if (!m) throw new PostError("Data inválida.");
  return { year: +m[1], month: +m[2], day: +m[3] };
}

// Instante (UTC) que corresponde a uma data/hora de parede em São Paulo.
// Calcula o deslocamento do fuso naquele momento (funciona mesmo se o horário de verão voltar).
export function zonedToUtc(key: DayKey, hour = 0, minute = 0, second = 0): Date {
  const { year, month, day } = parseKey(key);
  const wall = Date.UTC(year, month - 1, day, hour, minute, second);
  let guess = wall;
  for (let i = 0; i < 2; i++) {
    const p = zonedParts(new Date(guess));
    const seen = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
    guess += wall - seen;
  }
  return new Date(guess);
}

// Aritmética de dias no calendário (sem fuso: só a data).
export function addDays(key: DayKey, n: number): DayKey {
  const { year, month, day } = parseKey(key);
  const d = new Date(Date.UTC(year, month - 1, day + n));
  return keyOf(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

export function addMonths(key: DayKey, n: number): DayKey {
  const { year, month } = parseKey(key);
  const d = new Date(Date.UTC(year, month - 1 + n, 1));
  return keyOf(d.getUTCFullYear(), d.getUTCMonth() + 1, 1);
}

export const weekdayOf = (key: DayKey) => {
  const { year, month, day } = parseKey(key);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay(); // 0 = domingo
};

// Semana começa no domingo, como nos calendários brasileiros.
export const startOfWeek = (key: DayKey) => addDays(key, -weekdayOf(key));
export const monthOf = (key: DayKey) => key.slice(0, 7);

export type CalendarRange = {
  view: CalendarView;
  anchor: DayKey;
  days: DayKey[]; // dias exibidos na grade (mês: 5 ou 6 semanas completas)
  from: Date; // início do primeiro dia (inclusivo)
  to: Date; // início do dia seguinte ao último (exclusivo)
  prev: DayKey;
  next: DayKey;
};

export function calendarRange(view: CalendarView, anchor: DayKey): CalendarRange {
  let first: DayKey;
  let count: number;
  if (view === "semana") {
    first = startOfWeek(anchor);
    count = 7;
  } else {
    const monthStart = `${monthOf(anchor)}-01`;
    first = startOfWeek(monthStart);
    const lastOfMonth = addDays(addMonths(monthStart, 1), -1);
    const end = addDays(startOfWeek(lastOfMonth), 6);
    count = (zonedToUtc(end).getTime() - zonedToUtc(first).getTime()) / 86_400_000 + 1;
    count = Math.round(count);
  }
  const days = Array.from({ length: count }, (_, i) => addDays(first, i));
  return {
    view,
    anchor,
    days,
    from: zonedToUtc(days[0]),
    to: zonedToUtc(addDays(days[days.length - 1], 1)),
    prev: view === "semana" ? addDays(anchor, -7) : addMonths(anchor, -1),
    next: view === "semana" ? addDays(anchor, 7) : addMonths(anchor, 1),
  };
}

const monthTitleFmt = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", month: "long", year: "numeric" });
const shortFmt = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", day: "numeric", month: "short" });

export function rangeTitle(r: CalendarRange): string {
  const asUtc = (k: DayKey) => { const p = parseKey(k); return new Date(Date.UTC(p.year, p.month - 1, p.day)); };
  if (r.view === "mes") {
    const t = monthTitleFmt.format(asUtc(r.anchor));
    return t.charAt(0).toUpperCase() + t.slice(1);
  }
  const a = r.days[0], b = r.days[6];
  return `${shortFmt.format(asUtc(a))} – ${shortFmt.format(asUtc(b))} de ${parseKey(b).year}`.replace(/\./g, "");
}

// Horário sugerido ao criar um post a partir de um dia do calendário: 9h, ou a próxima hora
// cheia se for hoje e já passou das 9h. Dia passado ou inválido: sem sugestão.
export function suggestedTimeForDay(day: unknown, now = new Date()): Date | null {
  if (!isDayKey(day)) return null;
  const at9 = zonedToUtc(day, 9);
  if (at9 > now) return at9;
  if (day !== dayKeyOf(now)) return null;
  const nextHour = zonedParts(now).hour + 1;
  return nextHour > 23 ? null : zonedToUtc(day, nextHour);
}

// ---------- Status mostrado no calendário ----------

export type CalendarStatus = "agendada" | "publicando" | "publicada" | "parcial" | "erro";

export function calendarStatus(status: PostStatus): CalendarStatus {
  switch (status) {
    case "SCHEDULED": return "agendada";
    case "PUBLISHING": return "publicando";
    case "DONE": return "publicada";
    case "PARTIAL": return "parcial";
    case "FAILED": return "erro";
  }
}

// ---------- Consulta ----------

export type CalendarEvent = {
  id: string;
  day: DayKey;
  time: string; // "14:30" em São Paulo
  scheduledAt: string; // ISO
  status: CalendarStatus;
  canReschedule: boolean;
  canCancel: boolean;
  canRetry: boolean;
  caption: string;
  company: { id: string; name: string };
  media: { kind: "IMAGE" | "VIDEO"; url: string | null };
  targets: {
    id: string;
    platform: Platform;
    accountName: string;
    status: "PENDING" | "PUBLISHED" | "FAILED";
    url: string | null;
    error: string | null;
    caption: string | null; // legenda própria da rede, se houver
    publishedAt: string | null;
  }[];
};

// scope: id do workspace, ou o filtro de empresas que a pessoa pode ver (companyWhere da sessão).
export async function listCalendarEvents(
  scope: string | Prisma.CompanyWhereInput,
  opts: { from: Date; to: Date; companyId?: string; platform?: Platform },
): Promise<CalendarEvent[]> {
  const where: Prisma.PostWhereInput = {
    company: { ...(typeof scope === "string" ? { workspaceId: scope } : scope), ...(opts.companyId ? { id: opts.companyId } : {}) },
    scheduledAt: { gte: opts.from, lt: opts.to },
    ...(opts.platform ? { targets: { some: { socialAccount: { platform: opts.platform } } } } : {}),
  };
  const posts = await db.post.findMany({
    where,
    include: {
      company: { select: { id: true, name: true } },
      media: true,
      targets: {
        where: opts.platform ? { socialAccount: { platform: opts.platform } } : undefined,
        include: { socialAccount: { select: { platform: true, name: true } } },
      },
    },
    orderBy: { scheduledAt: "asc" },
    take: 1000,
  });
  return posts.map((p) => {
    const z = zonedParts(p.scheduledAt);
    // A mídia é apagada depois que tudo sai; só mostra a prévia enquanto ela existe.
    const mediaAlive = p.status !== "DONE";
    return {
      id: p.id,
      day: keyOf(z.year, z.month, z.day),
      time: `${pad(z.hour)}:${pad(z.minute)}`,
      scheduledAt: p.scheduledAt.toISOString(),
      status: calendarStatus(p.status),
      canReschedule: p.status === "SCHEDULED",
      canCancel: p.status !== "PUBLISHING" && !p.targets.some((t) => t.status === "PUBLISHED"),
      canRetry: p.status !== "PUBLISHING" && p.targets.some((t) => t.status === "FAILED"),
      caption: p.caption,
      company: p.company,
      media: { kind: p.media.kind, url: mediaAlive ? `/media/${p.media.fileName}` : null },
      targets: p.targets.map((t) => ({
        id: t.id,
        platform: t.socialAccount.platform,
        accountName: t.socialAccount.name,
        status: t.status,
        url: t.url,
        error: t.error,
        caption: t.captionOverride,
        publishedAt: t.publishedAt?.toISOString() ?? null,
      })),
    };
  });
}

// Arrastar no calendário: muda o dia e mantém o horário (em São Paulo).
// Se o dia escolhido for hoje e o horário já passou, não deixa: publicar já é outra ação.
export async function movePostToDay(workspaceId: string, postId: string, day: DayKey, now = new Date()) {
  if (!isDayKey(day)) throw new PostError("Data inválida.");
  const post = await db.post.findFirst({ where: { id: postId, company: { workspaceId } } });
  if (!post) throw new PostError("Publicação não encontrada.");
  const z = zonedParts(post.scheduledAt);
  const when = zonedToUtc(day, z.hour, z.minute, z.second);
  if (when.getTime() <= now.getTime()) throw new PostError("Esse horário já passou. Escolha um dia no futuro.");
  await reschedulePost(workspaceId, postId, when);
  return when;
}
