import { db } from "./db";
import { FREE_LIMITS, isActivePlan, limitsOf, PLAN_SELECT, type PlanState } from "./plans";
import { removePostJob } from "./queue";
import type { Platform } from "@/generated/prisma/enums";

export class LimitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LimitError";
  }
}

export const INACTIVE_MESSAGE = "Sua conta está sem plano. Assine o Pro para voltar a criar e publicar (nada foi apagado).";

// Limites do plano; sem plano ativo, qualquer criação para aqui com uma mensagem clara.
async function planOf(workspaceId: string) {
  const ws = await db.workspace.findUniqueOrThrow({ where: { id: workspaceId }, select: PLAN_SELECT });
  if (!isActivePlan(ws.plan)) throw new LimitError(INACTIVE_MESSAGE);
  return limitsOf(ws);
}

export async function assertActivePlan(workspaceId: string) {
  await planOf(workspaceId);
}

export async function assertCanCreateCompany(workspaceId: string) {
  const plan = await planOf(workspaceId);
  const n = await db.company.count({ where: { workspaceId } });
  if (n >= plan.maxCompanies)
    throw new LimitError(`O plano ${plan.label} permite até ${plan.maxCompanies} empresa(s). Assine um plano maior para adicionar mais.`);
}

export async function assertCanConnectAccount(workspaceId: string, platform: Platform, newCount = 1) {
  const plan = await planOf(workspaceId);
  if (!plan.platforms.includes(platform))
    throw new LimitError(`A rede ${platform} não está disponível no plano ${plan.label}.`);
  const n = await db.socialAccount.count({ where: { company: { workspaceId } } });
  if (n + newCount > plan.maxSocialAccounts)
    throw new LimitError(`O plano ${plan.label} permite até ${plan.maxSocialAccounts} contas conectadas.`);
}

// Posts que ainda ocupam vaga: agendados ou publicando agora.
export const OPEN_POST_STATUSES = ["SCHEDULED", "PUBLISHING"] as const;

export async function countOpenPosts(workspaceId: string) {
  return db.post.count({ where: { company: { workspaceId }, status: { in: [...OPEN_POST_STATUSES] } } });
}

export async function assertCanSchedule(workspaceId: string) {
  const plan = await planOf(workspaceId);
  if (!Number.isFinite(plan.maxScheduledAtOnce)) return;
  const n = await countOpenPosts(workspaceId);
  if (n >= plan.maxScheduledAtOnce)
    throw new LimitError(
      `O plano ${plan.label} permite até ${plan.maxScheduledAtOnce} publicações agendadas ao mesmo tempo. ` +
        `Assim que uma for publicada, a vaga libera. Assine o Pro para agendar sem limite.`,
    );
}

// ---------- Conta com mais do que o plano permite (o teste ou o plano pago acabou) ----------

// Contas de rede que podem publicar no plano, ou null = todas. No Grátis valem as primeiras conectadas da empresa
// mais antiga que tem redes; para trocar, a pessoa desconecta uma das que estão valendo.
export async function usableAccounts(workspaceId: string, ws: PlanState): Promise<Set<string> | null> {
  const plan = limitsOf(ws);
  if (!Number.isFinite(plan.maxSocialAccounts)) return null;
  const rows = await db.socialAccount.findMany({
    where: { company: { workspaceId }, platform: { in: plan.platforms } },
    orderBy: [{ company: { createdAt: "asc" } }, { companyId: "asc" }, { createdAt: "asc" }, { id: "asc" }],
    select: { id: true, companyId: true },
  });
  const companies = [...new Set(rows.map((r) => r.companyId))].slice(0, plan.maxCompanies);
  return new Set(rows.filter((r) => companies.includes(r.companyId)).slice(0, plan.maxSocialAccounts).map((r) => r.id));
}

export const ACCOUNT_OUT_MESSAGE =
  `O plano ${FREE_LIMITS.label} publica em até ${FREE_LIMITS.maxSocialAccounts} contas de ${FREE_LIMITS.maxCompanies} empresa, e esta não está entre elas. ` +
  "Assine o Pro ou desconecte uma das outras em Contas.";

export async function assertAccountsInPlan(workspaceId: string, accounts: { id: string; name: string }[]) {
  const ws = await db.workspace.findUniqueOrThrow({ where: { id: workspaceId }, select: PLAN_SELECT });
  const usable = await usableAccounts(workspaceId, ws);
  const out = usable && accounts.find((a) => !usable.has(a.id));
  if (out) throw new LimitError(`${out.name}: ${ACCOUNT_OUT_MESSAGE}`);
}

export const EXCESS_HELD_MESSAGE =
  `Retido: o plano ${FREE_LIMITS.label} permite até ${FREE_LIMITS.maxScheduledAtOnce} publicações agendadas ao mesmo tempo. ` +
  "Assine o Pro, ou espere liberar uma vaga, e clique em Tentar de novo.";

// Contas no Grátis com mais agendamentos que o limite (sobraram do teste ou do plano pago): ficam os próximos
// a sair, e os outros viram "não publicado" com o motivo. Nada é apagado. O worker roda de hora em hora.
export async function holdExcessPosts() {
  const max = FREE_LIMITS.maxScheduledAtOnce;
  const free = await db.workspace.findMany({ where: { plan: "FREE", companies: { some: { posts: { some: { status: "SCHEDULED" } } } } }, select: { id: true } });
  let held = 0;
  for (const w of free) {
    const extra = await db.post.findMany({
      where: { company: { workspaceId: w.id }, status: "SCHEDULED" },
      orderBy: [{ scheduledAt: "asc" }, { id: "asc" }], skip: max,
      select: { id: true, targets: { where: { status: "PUBLISHED" }, select: { id: true } } },
    });
    for (const p of extra) {
      // Só se ainda estiver agendado: o post pode ter começado a sair neste instante.
      const { count } = await db.post.updateMany({ where: { id: p.id, status: "SCHEDULED" }, data: { status: p.targets.length ? "PARTIAL" : "FAILED" } });
      if (!count) continue;
      await db.postTarget.updateMany({ where: { postId: p.id, status: "PENDING" }, data: { status: "FAILED", error: EXCESS_HELD_MESSAGE } });
      await removePostJob(p.id).catch(() => {}); // sem destinos pendentes, o worker ignora o job
      held++;
    }
  }
  return held;
}
