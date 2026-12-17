// Painel de administração: consultas e ações sobre usuários, planos e o sistema.
// Quem pode usar e a verificação em duas etapas ficam em admin-session.ts.
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import { auth } from "./auth";
import { db } from "./db";
import { env } from "./env";
import { cancelPreapproval } from "./mercadopago";
import { applyPreapproval } from "./billing";
import { publishQueue, removePostJob } from "./queue";
import { removeFile } from "./storage";
import { PLANS, trialEnd } from "./plans";
import type { Plan } from "@/generated/prisma/enums";

export class AdminError extends Error {}

export const adminEmails = () =>
  env.ADMIN_EMAILS.split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
export const isAdminEmail = (email: string | null | undefined) =>
  !!email && adminEmails().includes(email.toLowerCase());

// Cookie do painel: código do app autenticador confirmado neste navegador (assinado, expira em 12 h).
export const STEP_UP_HOURS = 12;
const stepUpSig = (userId: string, exp: number) =>
  crypto.createHmac("sha256", env.BETTER_AUTH_SECRET).update(`admin:${userId}:${exp}`).digest("base64url");

export function stepUpValue(userId: string, now = Date.now()) {
  const exp = Math.floor(now / 1000) + STEP_UP_HOURS * 3600;
  return `${exp}.${stepUpSig(userId, exp)}`;
}

export function stepUpValid(value: string | undefined, userId: string, now = Date.now()) {
  const [expStr, sig] = (value ?? "").split(".");
  const exp = Number(expStr);
  if (!exp || !sig || exp * 1000 < now) return false;
  const want = Buffer.from(stepUpSig(userId, exp));
  const got = Buffer.from(sig);
  return want.length === got.length && crypto.timingSafeEqual(want, got);
}

export async function logAdmin(adminId: string, action: string, targetId?: string | null, detail?: string | null) {
  await db.adminLog.create({ data: { adminId, action, targetId: targetId ?? null, detail: detail ?? null } });
}

// ---------- Usuários ----------

const PAGE_SIZE = 30;

export async function listUsers({ q = "", page = 1 }: { q?: string; page?: number } = {}) {
  const where = q.trim()
    ? { OR: [{ email: { contains: q.trim(), mode: "insensitive" as const } }, { name: { contains: q.trim(), mode: "insensitive" as const } }] }
    : {};
  const [total, users] = await Promise.all([
    db.user.count({ where }),
    db.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (Math.max(1, page) - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: {
        memberships: {
          where: { role: "OWNER" },
          include: { workspace: { include: { subscription: true, _count: { select: { companies: true } } } } },
        },
        sessions: { orderBy: { updatedAt: "desc" }, take: 1, select: { updatedAt: true } },
      },
    }),
  ]);
  return { total, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)), users };
}

export async function getUserDetail(userId: string) {
  const user = await db.user.findUnique({
    where: { id: userId },
    include: {
      accounts: { select: { providerId: true } },
      sessions: { orderBy: { updatedAt: "desc" }, take: 5, select: { updatedAt: true, ipAddress: true, userAgent: true } },
      memberships: {
        include: {
          workspace: {
            include: {
              subscription: true,
              companies: { include: { _count: { select: { accounts: true, posts: true } } } },
              pixPayments: { orderBy: { createdAt: "desc" }, take: 5 },
            },
          },
        },
      },
    },
  });
  if (!user) throw new AdminError("Usuário não encontrado.");
  return user;
}

// Cria um usuário com senha (ganha o workspace em teste grátis, como no cadastro do site).
export async function createUser(adminId: string, input: { name: string; email: string; password: string }) {
  const email = input.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new AdminError("E-mail inválido.");
  if (input.password.length < 8) throw new AdminError("A senha precisa ter pelo menos 8 caracteres.");
  if (await db.user.findUnique({ where: { email } })) throw new AdminError("Já existe uma conta com esse e-mail.");
  const r = await auth.api.createUser({ body: { name: input.name.trim() || email, email, password: input.password, role: "user" } });
  await logAdmin(adminId, "criar usuário", r.user.id, email);
  return r.user;
}

// Desativar: a pessoa não entra mais (sessões encerradas) e os posts dela ficam retidos.
export async function setUserActive(adminId: string, userId: string, active: boolean) {
  if (userId === adminId) throw new AdminError("Você não pode desativar a própria conta.");
  const user = await db.user.update({
    where: { id: userId },
    data: active ? { banned: false, banReason: null, banExpires: null } : { banned: true, banReason: "Desativado pelo administrador" },
  });
  if (!active) await db.session.deleteMany({ where: { userId } });
  await logAdmin(adminId, active ? "ativar usuário" : "desativar usuário", userId, user.email);
}

// Cancela a assinatura no cartão (Mercado Pago). O Pro continua até o fim do período pago.
export async function cancelSubscription(adminId: string, workspaceId: string) {
  const sub = await db.subscription.findUnique({ where: { workspaceId } });
  if (!sub || sub.status === "CANCELLED") throw new AdminError("Não há assinatura ativa no cartão.");
  await applyPreapproval(await cancelPreapproval(sub.externalId));
  await logAdmin(adminId, "cancelar assinatura", workspaceId, sub.externalId);
}

// Muda o plano à mão:
// - TRIAL: teste grátis até `until` (padrão 14 dias).
// - PRO: Pro liberado até `until` (cortesia; sem e-mail de renovação).
// - INACTIVE: sem plano (posts ficam retidos, nada é apagado).
// Com assinatura ativa no cartão, a sincronização com o Mercado Pago a deixaria no Pro: cancele antes.
export async function setWorkspacePlan(adminId: string, workspaceId: string, plan: Plan, until?: Date | null) {
  const ws = await db.workspace.findUnique({ where: { id: workspaceId }, include: { subscription: true } });
  if (!ws) throw new AdminError("Workspace não encontrado.");
  const now = new Date();
  if (plan !== "PRO" && ws.subscription?.status === "AUTHORIZED")
    throw new AdminError("Este cliente tem assinatura ativa no cartão. Cancele a assinatura antes de mudar o plano.");
  if (until && until <= now) throw new AdminError("A data precisa ser no futuro.");
  const data =
    plan === "TRIAL" ? { plan, trialEndsAt: until ?? trialEnd(now), trialReminderSentAt: null, pixPaidUntil: null }
    : plan === "PRO" ? (until ? { plan, pixPaidUntil: until, pixReminderSentFor: until } : { plan })
    : { plan, trialEndsAt: null, pixPaidUntil: null };
  if (plan === "PRO" && !until && ws.subscription?.status !== "AUTHORIZED")
    throw new AdminError("Informe até quando o Pro fica liberado.");
  await db.workspace.update({ where: { id: workspaceId }, data });
  await logAdmin(adminId, "mudar plano", workspaceId, `${ws.plan} → ${plan}${until ? ` até ${until.toISOString().slice(0, 10)}` : ""}`);
}

// Apaga o usuário e tudo dos workspaces em que ele é o único dono: empresas, contas, posts,
// mídias (também no servidor de arquivos) e a assinatura no Mercado Pago. Não tem volta.
export async function deleteUser(adminId: string, userId: string) {
  if (userId === adminId) throw new AdminError("Você não pode apagar a própria conta.");
  const user = await db.user.findUnique({
    where: { id: userId },
    include: { memberships: { include: { workspace: { include: { memberships: true, subscription: true } } } } },
  });
  if (!user) throw new AdminError("Usuário não encontrado.");
  for (const m of user.memberships) {
    const ws = m.workspace;
    const otherOwners = ws.memberships.filter((x) => x.userId !== userId && x.role === "OWNER");
    if (otherOwners.length > 0) continue; // workspace compartilhado: só sai o vínculo
    if (ws.subscription && ws.subscription.status !== "CANCELLED")
      await cancelPreapproval(ws.subscription.externalId).catch((e) => console.error("[admin] falha ao cancelar assinatura", e));
    const posts = await db.post.findMany({ where: { company: { workspaceId: ws.id }, status: { in: ["SCHEDULED", "PUBLISHING"] } }, select: { id: true } });
    for (const p of posts) await removePostJob(p.id).catch(() => {});
    const media = await db.media.findMany({ where: { workspaceId: ws.id, expiredAt: null }, select: { fileName: true } });
    for (const f of media) await removeFile(f.fileName).catch(() => {});
    await db.$transaction([
      db.post.deleteMany({ where: { company: { workspaceId: ws.id } } }),
      db.workspace.delete({ where: { id: ws.id } }),
    ]);
  }
  await db.user.delete({ where: { id: userId } });
  await logAdmin(adminId, "apagar usuário", userId, user.email);
}

// ---------- Estatísticas ----------

export async function systemStats(now = new Date()) {
  const day = 86_400_000;
  const since = (d: number) => new Date(now.getTime() - d * day);
  const [users, users7, users30, banned, plans, subs, posts30, mediaBytes, dbSize, recentLogs] = await Promise.all([
    db.user.count(),
    db.user.count({ where: { createdAt: { gte: since(7) } } }),
    db.user.count({ where: { createdAt: { gte: since(30) } } }),
    db.user.count({ where: { banned: true } }),
    db.workspace.groupBy({ by: ["plan"], _count: true }),
    db.subscription.count({ where: { status: "AUTHORIZED" } }),
    db.post.groupBy({ by: ["status"], where: { createdAt: { gte: since(30) } }, _count: true }),
    db.media.aggregate({ where: { expiredAt: null }, _sum: { size: true }, _count: true }),
    db.$queryRaw<{ size: bigint }[]>`SELECT pg_database_size(current_database()) AS size`.catch(() => [{ size: BigInt(0) }]),
    db.adminLog.findMany({ orderBy: { createdAt: "desc" }, take: 10 }),
  ]);
  const byPlan = Object.fromEntries(plans.map((p) => [p.plan, p._count])) as Partial<Record<Plan, number>>;
  const queue = await publishQueue().getJobCounts("waiting", "delayed", "active", "failed").catch(() => null);
  let disk: { total: number; free: number } | null = null;
  try {
    const s = fs.statfsSync("/");
    disk = { total: s.blocks * s.bsize, free: s.bavail * s.bsize };
  } catch { /* sem statfs */ }
  return {
    users: { total: users, last7: users7, last30: users30, banned },
    plans: byPlan,
    paying: { card: subs, pro: byPlan.PRO ?? 0, mrr: (byPlan.PRO ?? 0) * env.PRO_PRICE_BRL },
    posts30: Object.fromEntries(posts30.map((p) => [p.status, p._count])) as Record<string, number>,
    media: { files: mediaBytes._count, bytes: mediaBytes._sum.size ?? 0 },
    server: {
      load: os.loadavg(),
      cpus: os.cpus().length,
      memTotal: os.totalmem(),
      memFree: os.freemem(),
      uptime: os.uptime(),
      processMem: process.memoryUsage().rss,
      disk,
      dbBytes: Number(dbSize[0]?.size ?? 0),
    },
    queue,
    recentLogs,
    planLabels: Object.fromEntries(Object.entries(PLANS).map(([k, v]) => [k, v.label])) as Record<Plan, string>,
  };
}
