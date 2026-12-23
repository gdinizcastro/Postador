// Regras de negócio de empresas e contas de rede.
// Tudo recebe o workspaceId do usuário logado e filtra por ele: uma empresa ou conta
// de outro workspace nunca é lida nem alterada (isolamento entre clientes).
import { db } from "./db";
import { assertCanCreateCompany, LimitError } from "./limits";
import { limitsOf, PLAN_SELECT, type PlanLimits } from "./plans";
import { X_CONNECT_MESSAGE } from "./x-credits";
import { decrypt } from "./crypto";
import { loadAccount, saveDiscoveredAccounts } from "./social";
import { listPinterestBoards, type PinterestBoard } from "./social/pinterest";
import { tiktokRevoke } from "./social/tiktok";
import { blueskyLogout, BLUESKY_ENTRYWAY } from "./social/bluesky";
import { youtubeRevoke } from "./social/youtube";
import type { DiscoveredAccount } from "./social/types";

export class NotFoundError extends Error {
  constructor(message = "Não encontrado.") {
    super(message);
    this.name = "NotFoundError";
  }
}

export function normalizeCompanyName(raw: unknown): string {
  const name = String(raw ?? "").replace(/\s+/g, " ").trim();
  if (name.length < 2) throw new LimitError("O nome da empresa precisa ter pelo menos 2 caracteres.");
  if (name.length > 80) throw new LimitError("O nome da empresa pode ter até 80 caracteres.");
  return name;
}

export function listCompanies(workspaceId: string) {
  return db.company.findMany({
    where: { workspaceId },
    orderBy: { createdAt: "asc" },
    include: { _count: { select: { accounts: true } } },
  });
}

export async function findCompany(workspaceId: string, companyId: string | null | undefined) {
  if (!companyId) return null;
  return db.company.findFirst({ where: { id: companyId, workspaceId } });
}

async function getCompanyOrThrow(workspaceId: string, companyId: string) {
  const c = await findCompany(workspaceId, companyId);
  if (!c) throw new NotFoundError("Empresa não encontrada.");
  return c;
}

export async function createCompany(workspaceId: string, rawName: unknown) {
  const name = normalizeCompanyName(rawName);
  await assertCanCreateCompany(workspaceId);
  return db.company.create({ data: { workspaceId, name } });
}

export async function renameCompany(workspaceId: string, companyId: string, rawName: unknown) {
  const name = normalizeCompanyName(rawName);
  await getCompanyOrThrow(workspaceId, companyId);
  return db.company.update({ where: { id: companyId }, data: { name } });
}

// Apaga a empresa com suas contas e publicações (cascade no banco).
export async function deleteCompany(workspaceId: string, companyId: string) {
  await getCompanyOrThrow(workspaceId, companyId);
  await db.company.delete({ where: { id: companyId } });
}

export async function listAccounts(workspaceId: string, companyId: string) {
  await getCompanyOrThrow(workspaceId, companyId);
  return db.socialAccount.findMany({
    where: { companyId },
    orderBy: [{ platform: "asc" }, { name: "asc" }],
    // Nunca devolve os tokens para a interface.
    select: { id: true, platform: true, name: true, subtitle: true, externalId: true, expiresAt: true, createdAt: true,
      destinationId: true, destinationName: true, needsReconnect: true, companyId: true },
  });
}

export async function disconnectAccount(workspaceId: string, accountId: string) {
  const acc = await db.socialAccount.findFirst({ where: { id: accountId, company: { workspaceId } } });
  if (!acc) throw new NotFoundError("Conta não encontrada.");
  await db.socialAccount.delete({ where: { id: acc.id } });
  // TikTok e YouTube: revoga a autorização se nenhuma outra empresa usa a mesma conta
  // (revogar derruba todos os tokens daquele usuário no app). Falha aqui não impede desconectar.
  if (acc.platform === "TIKTOK" || acc.platform === "YOUTUBE") {
    const stillUsed = await db.socialAccount.count({ where: { platform: acc.platform, externalId: acc.externalId } });
    if (stillUsed) return;
    if (acc.platform === "TIKTOK") await tiktokRevoke(decrypt(acc.accessTokenEnc)).catch(() => {});
    else await youtubeRevoke(decrypt(acc.refreshTokenEnc ?? acc.accessTokenEnc)).catch(() => {});
  }
  // Bluesky: cada conexão tem sua própria sessão; encerra a desta.
  if (acc.platform === "BLUESKY" && acc.refreshTokenEnc)
    await blueskyLogout(acc.serviceUrl || BLUESKY_ENTRYWAY, decrypt(acc.refreshTokenEnc)).catch(() => {});
}

const key = (a: { platform: string; externalId: string }) => `${a.platform}:${a.externalId}`;

export type AccountSelection = {
  accepted: DiscoveredAccount[];
  skipped: { account: DiscoveredAccount; reason: string }[];
};

// Decide quais contas encontradas no OAuth cabem no plano. Reconectar uma conta que
// já está na empresa só renova o token e não conta no limite.
export function selectAccountsWithinPlan(
  plan: PlanLimits,
  workspaceAccountCount: number,
  alreadyInCompany: Set<string>,
  found: DiscoveredAccount[],
): AccountSelection {
  const accepted: DiscoveredAccount[] = [];
  const skipped: AccountSelection["skipped"] = [];
  const seen = new Set<string>();
  let total = workspaceAccountCount;
  for (const a of found) {
    const k = key(a);
    if (seen.has(k)) continue;
    seen.add(k);
    if (!plan.platforms.includes(a.platform)) {
      skipped.push({ account: a, reason: `A rede ${a.platform} não está disponível no plano ${plan.label}.` });
      continue;
    }
    if (alreadyInCompany.has(k)) {
      accepted.push(a);
      continue;
    }
    if (total >= plan.maxSocialAccounts) {
      skipped.push({ account: a, reason: `O plano ${plan.label} permite até ${plan.maxSocialAccounts} contas conectadas.` });
      continue;
    }
    total++;
    accepted.push(a);
  }
  return { accepted, skipped };
}

// Salva na empresa as contas que o usuário autorizou, respeitando o plano.
export async function connectDiscoveredAccounts(workspaceId: string, companyId: string, found: DiscoveredAccount[]) {
  await getCompanyOrThrow(workspaceId, companyId);
  const ws = await db.workspace.findUniqueOrThrow({ where: { id: workspaceId }, select: { ...PLAN_SELECT, xCredits: true } });
  const [count, existing] = await Promise.all([
    db.socialAccount.count({ where: { company: { workspaceId } } }),
    db.socialAccount.findMany({ where: { companyId }, select: { platform: true, externalId: true } }),
  ]);
  // X: publicar lá usa créditos comprados; sem nenhum, a conta não é conectada.
  const noCredits = ws.xCredits > 0 ? [] : found.filter((a) => a.platform === "X");
  const selection = selectAccountsWithinPlan(limitsOf(ws), count, new Set(existing.map(key)), found.filter((a) => !noCredits.includes(a)));
  selection.skipped.push(...noCredits.map((account) => ({ account, reason: X_CONNECT_MESSAGE })));
  await saveDiscoveredAccounts(companyId, selection.accepted);
  return selection;
}

// Pinterest: pastas (boards) da conta, para escolher onde os pins são criados.
async function pinterestAccountOrThrow(workspaceId: string, accountId: string) {
  const sa = await db.socialAccount.findFirst({ where: { id: accountId, platform: "PINTEREST", company: { workspaceId } } });
  if (!sa) throw new NotFoundError("Conta do Pinterest não encontrada.");
  return sa;
}

export async function pinterestBoards(workspaceId: string, accountId: string): Promise<PinterestBoard[]> {
  const acc = await loadAccount(await pinterestAccountOrThrow(workspaceId, accountId));
  return listPinterestBoards(acc.accessToken);
}

export async function setPinterestBoard(workspaceId: string, accountId: string, boardId: string) {
  const sa = await pinterestAccountOrThrow(workspaceId, accountId);
  const board = (await listPinterestBoards((await loadAccount(sa)).accessToken)).find((b) => b.id === boardId);
  if (!board) throw new NotFoundError("Pasta não encontrada nesta conta do Pinterest.");
  await db.socialAccount.update({ where: { id: sa.id }, data: { destinationId: board.id, destinationName: board.name } });
  return board;
}
