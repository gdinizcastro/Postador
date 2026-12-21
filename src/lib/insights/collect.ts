// Insights: coleta periódica no worker. Para cada conta conectada de um cliente ativo:
// 1) grava a foto do dia (seguidores e, com permissão completa, alcance e visualizações);
// 2) atualiza as métricas das publicações dos últimos POST_WINDOW_DAYS dias.
import { db } from "../db";
import { APP_TIMEZONE } from "../format";
import { loadAccount } from "../social";
import { isAuthError, markNeedsReconnect, reconnectMessage } from "../social/reconnect";
import { insightsReader, NeedsReconnect, type AccountStats } from "./networks";
import type { Platform } from "@/generated/prisma/enums";

export const POST_WINDOW_DAYS = 90;

// Dia de hoje em Brasília, como data (meia-noite UTC daquele dia, para a coluna DATE).
export const todayBR = (now = new Date()) => new Date(`${now.toLocaleDateString("en-CA", { timeZone: APP_TIMEZONE })}T00:00:00Z`);

const clean = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;

export async function collectAccount(socialAccountId: string, now = new Date()) {
  const sa = await db.socialAccount.findUnique({ where: { id: socialAccountId } });
  if (!sa) return { posts: 0 };
  const reader = insightsReader(sa.platform);
  if (!reader) return { posts: 0 };
  let warning: string | null = null;
  try {
    const acc = await loadAccount(sa);

    // Foto do dia da conta.
    let stats: AccountStats | null = null;
    try {
      stats = await reader.account(acc);
    } catch (e) {
      if (!(e instanceof NeedsReconnect)) throw e;
      warning = e.message;
      stats = (e.cause as AccountStats | undefined) ?? null;
    }
    if (stats) {
      const date = todayBR(now);
      const data = clean({ followers: stats.followers, views: stats.views, reach: stats.reach });
      await db.accountMetric.upsert({
        where: { socialAccountId_date: { socialAccountId: sa.id, date } },
        create: { socialAccountId: sa.id, date, ...data },
        update: data,
      });
    }

    // Publicações recentes desta conta.
    const targets = await db.postTarget.findMany({
      where: { socialAccountId: sa.id, status: "PUBLISHED", externalPostId: { not: null },
        publishedAt: { gte: new Date(now.getTime() - POST_WINDOW_DAYS * 86_400_000) } },
      select: { id: true, externalPostId: true },
    });
    const byExternal = new Map<string, string>();
    for (const t of targets) {
      let ext = t.externalPostId!;
      if (reader.resolveId) {
        const resolved = await reader.resolveId(acc, ext);
        if (!resolved) continue; // ainda processando na rede; tenta na próxima coleta
        if (resolved !== ext) {
          await db.postTarget.update({ where: { id: t.id }, data: { externalPostId: resolved } });
          ext = resolved;
        }
      }
      byExternal.set(ext, t.id);
    }
    const found = byExternal.size ? await reader.posts(acc, [...byExternal.keys()]) : new Map();
    for (const [ext, s] of found) {
      const postTargetId = byExternal.get(ext);
      if (!postTargetId) continue;
      const data = clean({ views: s.views, reach: s.reach, likes: s.likes, comments: s.comments, shares: s.shares, saves: s.saves, clicks: s.clicks });
      await db.postMetric.upsert({ where: { postTargetId }, create: { postTargetId, ...data }, update: data });
    }
    await db.socialAccount.update({ where: { id: sa.id }, data: { insightsAt: now, insightsError: warning } });
    return { posts: found.size };
  } catch (e) {
    const msg = (e as Error).message || "Erro desconhecido";
    // Token que não vale mais: mesmo aviso (e botão Reconectar) da tela Contas.
    if (isAuthError(msg)) await markNeedsReconnect(sa.id);
    await db.socialAccount.update({ where: { id: sa.id }, data: { insightsError: isAuthError(msg) ? reconnectMessage(sa.platform) : msg.slice(0, 300) } });
    throw e;
  }
}

// Todas as contas de clientes ativos (teste ou assinatura em dia), uma de cada vez (VPS pequeno).
export async function collectAllInsights(now = new Date()) {
  const accounts = await db.socialAccount.findMany({
    // Conta esperando reconexão fica de fora até a pessoa reconectar.
    where: { needsReconnect: false, company: { workspace: { plan: { not: "INACTIVE" } } } },
    select: { id: true, platform: true },
  });
  let done = 0;
  for (const a of accounts) {
    if (!insightsReader(a.platform)) continue;
    try {
      await collectAccount(a.id, now);
      done++;
    } catch (e) {
      console.error(`[insights] conta ${a.id} (${a.platform}):`, (e as Error).message);
    }
  }
  return done;
}

// "Atualizar agora" na tela de Insights: no máximo uma vez a cada REFRESH_MINUTES por empresa.
export const REFRESH_MINUTES = 15;
export async function refreshCompanyInsights(companyId: string, now = new Date(), exclude: Platform[] = []) {
  const accounts = await db.socialAccount.findMany({ where: { companyId, platform: { notIn: exclude } }, select: { id: true, platform: true, insightsAt: true } });
  const recent = accounts.some((a) => a.insightsAt && now.getTime() - a.insightsAt.getTime() < REFRESH_MINUTES * 60_000);
  if (recent) return { skipped: true, done: 0 };
  let done = 0;
  for (const a of accounts) {
    if (!insightsReader(a.platform)) continue;
    try {
      await collectAccount(a.id, now);
      done++;
    } catch { /* o motivo fica salvo na conta e aparece na tela */ }
  }
  return { skipped: false, done };
}
