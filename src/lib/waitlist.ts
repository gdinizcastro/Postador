// Lista de espera do site em inglês (/en): mede o interesse de quem está fora do Brasil
// antes de construirmos o app em inglês e a cobrança em dólar (Stripe).
import { z } from "zod";
import { db } from "./db";
import { env } from "./env";
import { brevoEnabled, sendEmail } from "./email/brevo";
import { waitlistJoinedEmail } from "./email/templates";
import type { Platform } from "@/generated/prisma/enums";

export const BUSINESS_TYPES = {
  solo: "Freelancer / social media manager",
  small_business: "Small business",
  agency: "Agency",
  creator: "Creator / influencer",
  other: "Other",
} as const;
export type BusinessType = keyof typeof BUSINESS_TYPES;

export const BRAND_RANGES = ["1", "2-5", "6-15", "16+"] as const;

export const WAITLIST_NETWORKS: Platform[] = ["INSTAGRAM", "FACEBOOK", "TIKTOK", "YOUTUBE", "PINTEREST", "THREADS", "BLUESKY", "X"];

const optionalText = (max: number) =>
  z.string().trim().max(max).optional().transform((v) => (v ? v : undefined));

export const waitlistSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email({ error: "Please enter a valid email." })).pipe(z.string().max(200)),
  name: optionalText(120),
  country: optionalText(80),
  businessType: z.enum(Object.keys(BUSINESS_TYPES) as [BusinessType, ...BusinessType[]]).optional().catch(undefined),
  brands: z.enum(BRAND_RANGES).optional().catch(undefined),
  networks: z.array(z.string()).default([]).transform((a) => [...new Set(a)].filter((n): n is Platform => WAITLIST_NETWORKS.includes(n as Platform))),
  message: optionalText(1000),
  source: optionalText(80),
});
export type WaitlistInput = z.input<typeof waitlistSchema>;

export type JoinResult = { ok: true; isNew: boolean } | { ok: false; error: string };

// Entra na lista (ou atualiza o cadastro de quem já estava). Avisa o contato@ quando é alguém novo.
export async function joinWaitlist(input: WaitlistInput): Promise<JoinResult> {
  const parsed = waitlistSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Please check the form." };
  const { email, ...data } = parsed.data;
  const existing = await db.waitlistEntry.findUnique({ where: { email }, select: { id: true } });
  const entry = existing
    ? await db.waitlistEntry.update({ where: { email }, data: { ...data, networks: data.networks } })
    : await db.waitlistEntry.create({ data: { email, ...data } });
  if (!existing) await notifyOwner(entry).catch((e) => console.error("[waitlist] falha ao avisar novo interessado", e));
  return { ok: true, isNew: !existing };
}

async function notifyOwner(e: { email: string; name: string | null; country: string | null; businessType: string | null; brands: string | null; networks: string[]; message: string | null }) {
  if (!brevoEnabled()) return;
  const total = await db.waitlistEntry.count();
  await sendEmail({ to: { email: env.EMAIL_FROM, name: "Postador" }, ...waitlistJoinedEmail({ ...e, total }) });
}

const PAGE_SIZE = 50;

export async function listWaitlist({ page = 1 }: { page?: number } = {}) {
  const [total, entries] = await Promise.all([
    db.waitlistEntry.count(),
    db.waitlistEntry.findMany({ orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE }),
  ]);
  return { total, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)), entries };
}

// Resumo para o admin: total, últimos 7 dias e contagem por país, tipo e rede.
export async function waitlistSummary(now = new Date()) {
  const all = await db.waitlistEntry.findMany({ select: { country: true, businessType: true, networks: true, createdAt: true } });
  const count = (vals: (string | null | undefined)[]) => {
    const m = new Map<string, number>();
    for (const v of vals) if (v) m.set(v, (m.get(v) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  };
  return {
    total: all.length,
    last7: all.filter((e) => e.createdAt.getTime() > now.getTime() - 7 * 86_400_000).length,
    countries: count(all.map((e) => e.country?.trim())),
    businessTypes: count(all.map((e) => e.businessType)),
    networks: count(all.flatMap((e) => e.networks)),
  };
}

const csvCell = (v: unknown) => {
  const s = v instanceof Date ? v.toISOString() : Array.isArray(v) ? v.join(" ") : String(v ?? "");
  // Evita fórmula ao abrir no Excel/Sheets.
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return /[",\n;]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export async function waitlistCsv() {
  const rows = await db.waitlistEntry.findMany({ orderBy: { createdAt: "asc" } });
  const head = ["createdAt", "email", "name", "country", "businessType", "brands", "networks", "message", "source"] as const;
  return [head.join(","), ...rows.map((r) => head.map((k) => csvCell(r[k])).join(","))].join("\n") + "\n";
}
