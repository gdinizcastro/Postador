// Painel de administração: consultas e ações sobre usuários, planos e o sistema.
// Quem pode usar e a verificação em duas etapas ficam em admin-session.ts.
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import { adminEmails, isAdminEmail } from "./admin-emails";
import { auth } from "./auth";
import { monthStart } from "./ai-captions";
import { db } from "./db";
import { env } from "./env";
import { cancelPreapproval } from "./mercadopago";
import { addXCredits, cancelXRecharge, removeXCredits, XCreditError } from "./x-credits";
import { formatCredits } from "./x-credits-shared";
import { applyPreapproval, BillingError } from "./billing";
import { publishQueue, removePostJob } from "./queue";
import { removeFile } from "./storage";
import { TIERS, trialEnd } from "./plans";
import type { Plan, PlanTier } from "@/generated/prisma/enums";

export class AdminError extends Error {}

export { adminEmails, isAdminEmail };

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

// A verificação em duas etapas é opcional: o painel só pede o código a quem a ativou na conta.
export const needsStepUp = (user: { id: string; twoFactorEnabled?: boolean | null }, cookie: string | undefined, now = Date.now()) =>
  !!user.twoFactorEnabled && !stepUpValid(cookie, user.id, now);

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
              xCreditSubscription: true,
              xCreditEntries: { orderBy: { createdAt: "desc" }, take: 10 },
              _count: { select: { apiKeys: { where: { revokedAt: null } }, mcpTokens: true, apiPosts: { where: { createdAt: { gte: monthStart() } } } } },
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
  if (userId === adminId) throw new AdminError("Você não pode suspender a própria conta.");
  const user = await db.user.update({
    where: { id: userId },
    data: active ? { banned: false, banReason: null, banExpires: null } : { banned: true, banReason: "Suspenso pelo administrador" },
  });
  if (!active) await db.session.deleteMany({ where: { userId } });
  await logAdmin(adminId, active ? "reativar conta" : "suspender conta", userId, user.email);
}

// Cliente que perdeu o celular e os códigos de reserva: volta a entrar só com e-mail e senha.
// Contas de administrador ficam de fora (cada um desliga a sua em Meus dados, com a senha).
export async function resetTwoFactor(adminId: string, userId: string) {
  const user = await db.user.findUnique({ where: { id: userId }, select: { email: true, twoFactorEnabled: true } });
  if (!user) throw new AdminError("Usuário não encontrado.");
  if (isAdminEmail(user.email)) throw new AdminError("A verificação de um administrador só é desligada por ele mesmo, em Meus dados.");
  if (!user.twoFactorEnabled) throw new AdminError("Esta conta não usa a verificação em duas etapas.");
  await db.$transaction([
    db.twoFactor.deleteMany({ where: { userId } }),
    db.user.update({ where: { id: userId }, data: { twoFactorEnabled: false } }),
  ]);
  await logAdmin(adminId, "desligar verificação em duas etapas do cliente", userId, user.email);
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
// - FREE: plano Grátis.
// - INACTIVE: sem plano (posts ficam retidos, nada é apagado).
// Com assinatura ativa no cartão, a sincronização com o Mercado Pago a deixaria no Pro: cancele antes.
// tier: qual plano pago liberar (Pro ou Pro + IA), quando plan = PRO.
export async function setWorkspacePlan(adminId: string, workspaceId: string, plan: Plan, until?: Date | null, tier: PlanTier = "PRO") {
  const ws = await db.workspace.findUnique({ where: { id: workspaceId }, include: { subscription: true } });
  if (!ws) throw new AdminError("Workspace não encontrado.");
  const now = new Date();
  if (plan !== "PRO" && ws.subscription?.status === "AUTHORIZED")
    throw new AdminError("Este cliente tem assinatura ativa no cartão. Cancele a assinatura antes de mudar o plano.");
  if (until && until <= now) throw new AdminError("A data precisa ser no futuro.");
  const data =
    plan === "TRIAL" ? { plan, trialEndsAt: until ?? trialEnd(now), trialReminderSentAt: null, pixPaidUntil: null }
    : plan === "PRO" ? (until ? { plan, tier, pixPaidUntil: until, pixReminderSentFor: until } : { plan, tier })
    : { plan, trialEndsAt: null, pixPaidUntil: null };
  if (plan === "PRO" && !until && ws.subscription?.status !== "AUTHORIZED")
    throw new AdminError("Informe até quando o Pro fica liberado.");
  await db.workspace.update({ where: { id: workspaceId }, data });
  await logAdmin(adminId, "mudar plano", workspaceId, `${ws.plan} → ${plan}${plan === "PRO" ? ` (${TIERS[tier].label})` : ""}${until ? ` até ${until.toISOString().slice(0, 10)}` : ""}`);
}

// Créditos do X colocados (positivo) ou tirados (negativo) à mão.
export async function adjustXCredits(adminId: string, workspaceId: string, credits: number, note = "") {
  if (!Number.isInteger(credits) || credits === 0 || Math.abs(credits) > 1_000_000) throw new AdminError("Informe uma quantidade de créditos válida.");
  const reason = note.trim().slice(0, 200) || undefined;
  if (credits > 0) await addXCredits(workspaceId, { kind: "ADMIN", credits, note: reason });
  else {
    try {
      await removeXCredits(workspaceId, -credits, reason);
    } catch (e) {
      throw e instanceof XCreditError ? new AdminError(e.message) : e;
    }
  }
  await logAdmin(adminId, credits > 0 ? "adicionar créditos do X" : "remover créditos do X", workspaceId, `${formatCredits(Math.abs(credits))}${reason ? ` (${reason})` : ""}`);
}

// API e MCP (ChatGPT, Claude, n8n) da conta: suspende ou libera. O painel do cliente continua funcionando.
export async function setAutomationSuspended(adminId: string, workspaceId: string, suspended: boolean) {
  await db.workspace.update({ where: { id: workspaceId }, data: { automationSuspendedAt: suspended ? new Date() : null } });
  await logAdmin(adminId, suspended ? "suspender API e IA" : "liberar API e IA", workspaceId);
}

export async function adminCancelXRecharge(adminId: string, workspaceId: string) {
  try {
    await cancelXRecharge(workspaceId);
  } catch (e) {
    throw e instanceof BillingError ? new AdminError(e.message) : e;
  }
  await logAdmin(adminId, "cancelar recarga do X", workspaceId);
}

// Apaga o usuário e tudo dos workspaces em que ele é o único dono: empresas, contas, posts,
// mídias (também no servidor de arquivos) e a assinatura no Mercado Pago. Não tem volta.
export async function deleteUser(adminId: string, userId: string) {
  if (userId === adminId) throw new AdminError("Você não pode apagar a própria conta.");
  const user = await db.user.findUnique({
    where: { id: userId },
    include: { memberships: { include: { workspace: { include: { memberships: true, subscription: true, xCreditSubscription: true } } } } },
  });
  if (!user) throw new AdminError("Usuário não encontrado.");
  for (const m of user.memberships) {
    const ws = m.workspace;
    const otherOwners = ws.memberships.filter((x) => x.userId !== userId && x.role === "OWNER");
    if (otherOwners.length > 0) continue; // workspace compartilhado: só sai o vínculo
    if (ws.subscription && ws.subscription.status !== "CANCELLED")
      await cancelPreapproval(ws.subscription.externalId).catch((e) => console.error("[admin] falha ao cancelar assinatura", e));
    if (ws.xCreditSubscription && ws.xCreditSubscription.status !== "CANCELLED")
      await cancelPreapproval(ws.xCreditSubscription.externalId).catch((e) => console.error("[admin] falha ao cancelar a recarga do X", e));
    const posts = await db.post.findMany({ where: { company: { workspaceId: ws.id }, status: { in: ["SCHEDULED", "PUBLISHING"] } }, select: { id: true } });
    for (const p of posts) await removePostJob(p.id).catch(() => {});
    const media = await db.media.findMany({ where: { workspaceId: ws.id }, select: { fileName: true, thumbName: true, expiredAt: true } });
    for (const f of media) {
      if (!f.expiredAt) await removeFile(f.fileName).catch(() => {});
      if (f.thumbName) await removeFile(f.thumbName).catch(() => {});
    }
    await db.$transaction([
      db.post.deleteMany({ where: { company: { workspaceId: ws.id } } }),
      db.workspace.delete({ where: { id: ws.id } }),
    ]);
  }
  // Tickets de suporte: os do painel e os que chegaram por e-mail ou pelo site com o mesmo endereço.
  await db.ticket.deleteMany({ where: { OR: [{ userId }, { email: user.email.toLowerCase() }] } });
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
    db.workspace.groupBy({ by: ["plan", "tier"], _count: true }),
    db.subscription.count({ where: { status: "AUTHORIZED" } }),
    db.post.groupBy({ by: ["status"], where: { createdAt: { gte: since(30) } }, _count: true }),
    db.media.aggregate({ where: { expiredAt: null }, _sum: { size: true }, _count: true }),
    db.$queryRaw<{ size: bigint }[]>`SELECT pg_database_size(current_database()) AS size`.catch(() => [{ size: BigInt(0) }]),
    db.adminLog.findMany({ orderBy: { createdAt: "desc" }, take: 10 }),
  ]);
  const byPlan: Partial<Record<Plan, number>> = {};
  for (const p of plans) byPlan[p.plan] = (byPlan[p.plan] ?? 0) + p._count;
  const paid = plans.filter((p) => p.plan === "PRO");
  const proAi = paid.filter((p) => p.tier === "PRO_AI").reduce((a, p) => a + p._count, 0);
  const agency = paid.filter((p) => p.tier === "AGENCY").reduce((a, p) => a + p._count, 0);
  // Receita mensal aproximada (preço mensal de cada plano; o anual entra como 1/12 do valor).
  const mrr = paid.reduce((a, p) => a + p._count * TIERS[p.tier].priceBRL, 0);
  const queue = await publishQueue().getJobCounts("waiting", "delayed", "active", "failed").catch(() => null);
  let disk: { total: number; free: number } | null = null;
  try {
    const s = fs.statfsSync("/");
    disk = { total: s.blocks * s.bsize, free: s.bavail * s.bsize };
  } catch { /* sem statfs */ }
  return {
    users: { total: users, last7: users7, last30: users30, banned },
    plans: byPlan,
    paying: { card: subs, pro: byPlan.PRO ?? 0, proAi, agency, mrr },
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
    planLabels: { TRIAL: "Teste grátis", PRO: "Pago", FREE: "Grátis", INACTIVE: "Sem plano" } as Record<Plan, string>,
  };
}

// ---------- Contas com uso pesado ----------
// Limites de "uso pesado" nos últimos 30 dias (não bloqueiam nada; só acendem o alerta no painel).
export const HEAVY = {
  posts30: 300, // publicações por rede (um post em 3 redes conta 3)
  upload30: 5 * 1024 ** 3, // bytes enviados
  stored: 10 * 1024 ** 3, // bytes guardados agora
  ai30: 250, // pedidos à IA de legendas
} as const;

export type UsageRow = {
  workspaceId: string; plan: Plan; email: string | null; userId: string | null; banned: boolean;
  posts30: number; upload30: number; stored: number; ai30: number; companies: number; score: number;
};

// As 10 contas que mais usam o sistema, com a "nota" = maior proporção entre uso e limite (1 = no limite).
export async function heavyUsage(now = new Date(), take = 10): Promise<UsageRow[]> {
  const since = new Date(now.getTime() - 30 * 86_400_000);
  const rows = await db.$queryRaw<Omit<UsageRow, "score">[]>`
    SELECT w.id AS "workspaceId", w.plan::text AS plan,
      (SELECT u.email FROM "Membership" m JOIN "user" u ON u.id = m."userId" WHERE m."workspaceId" = w.id AND m.role = 'OWNER' ORDER BY m."createdAt" LIMIT 1) AS email,
      (SELECT u.id FROM "Membership" m JOIN "user" u ON u.id = m."userId" WHERE m."workspaceId" = w.id AND m.role = 'OWNER' ORDER BY m."createdAt" LIMIT 1) AS "userId",
      COALESCE((SELECT bool_and(u.banned) FROM "Membership" m JOIN "user" u ON u.id = m."userId" WHERE m."workspaceId" = w.id AND m.role = 'OWNER'), false) AS banned,
      (SELECT count(*)::int FROM "PostTarget" t JOIN "Post" p ON p.id = t."postId" JOIN "Company" c ON c.id = p."companyId" WHERE c."workspaceId" = w.id AND p."createdAt" >= ${since}) AS "posts30",
      (SELECT COALESCE(sum(size), 0)::float8 FROM "Media" md WHERE md."workspaceId" = w.id AND md."createdAt" >= ${since}) AS "upload30",
      (SELECT COALESCE(sum(size), 0)::float8 FROM "Media" md WHERE md."workspaceId" = w.id AND md."expiredAt" IS NULL) AS stored,
      (SELECT count(*)::int FROM "AiUsage" a WHERE a."workspaceId" = w.id AND a."createdAt" >= ${since}) AS "ai30",
      (SELECT count(*)::int FROM "Company" c WHERE c."workspaceId" = w.id) AS companies
    FROM "Workspace" w`;
  return rows
    .map((r) => ({
      ...r,
      score: Math.max(r.posts30 / HEAVY.posts30, r.upload30 / HEAVY.upload30, r.stored / HEAVY.stored, r.ai30 / HEAVY.ai30),
    }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, take);
}
