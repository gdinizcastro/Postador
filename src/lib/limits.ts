import { db } from "./db";
import { isActivePlan, limitsOf, PLAN_SELECT } from "./plans";
import type { Platform } from "@/generated/prisma/enums";

export class LimitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LimitError";
  }
}

export const INACTIVE_MESSAGE = "Seu teste grátis ou sua assinatura terminou. Assine o Pro para voltar a criar e publicar (nada foi apagado).";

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
