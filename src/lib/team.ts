// Equipe do plano Agência: convites por e-mail, papéis, empresas de cada membro.
// Tudo recebe o workspaceId de quem está logado; dono não é editado nem removido por aqui.
import crypto from "node:crypto";
import { db } from "./db";
import { BASE_URL } from "./env";
import { LimitError } from "./limits";
import { onTeamInvite } from "./notify";
import { limitsOf, PLAN_SELECT, TIERS } from "./plans";
import { parseInviteRole, ROLE_LABEL, type InviteRole } from "./team-shared";

export class TeamError extends LimitError {
  constructor(message: string) {
    super(message);
    this.name = "TeamError";
  }
}

export const INVITE_DAYS = 7;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const hash = (token: string) => crypto.createHash("sha256").update(token).digest("hex");
const normEmail = (v: unknown) => String(v ?? "").trim().toLowerCase();

export type MemberAccessInput = { role: unknown; allCompanies: boolean; companyIds: unknown[] };

// Só empresas deste workspace; papel só entre os que podem ser dados (não dá para virar dono).
async function cleanAccess(workspaceId: string, input: MemberAccessInput) {
  const role: InviteRole = parseInviteRole(input.role);
  // Administrador sempre vê todas as empresas.
  const all = role === "ADMIN" || input.allCompanies;
  const wanted = [...new Set(input.companyIds.map(String))];
  const companyIds = all ? [] : (await db.company.findMany({ where: { workspaceId, id: { in: wanted } }, select: { id: true } })).map((c) => c.id);
  if (!all && companyIds.length === 0) throw new TeamError("Escolha pelo menos uma empresa ou marque \"Todas as empresas\".");
  return { role, allCompanies: all, companyIds };
}

// Pessoas na conta + convites ainda válidos (um convite pendente já ocupa a vaga).
export async function teamSeats(workspaceId: string, now = new Date()) {
  const [members, invites] = await Promise.all([
    db.membership.count({ where: { workspaceId } }),
    db.invitation.count({ where: { workspaceId, acceptedAt: null, expiresAt: { gt: now } } }),
  ]);
  return { members, invites, used: members + invites };
}

async function planOf(workspaceId: string) {
  const ws = await db.workspace.findUniqueOrThrow({ where: { id: workspaceId }, select: { id: true, name: true, ...PLAN_SELECT } });
  return { ws, limits: limitsOf(ws) };
}

export async function listTeam(workspaceId: string, now = new Date()) {
  const [members, invites] = await Promise.all([
    db.membership.findMany({
      where: { workspaceId },
      include: { user: { select: { id: true, name: true, email: true } }, companies: { select: { companyId: true } } },
      orderBy: [{ role: "asc" }, { createdAt: "asc" }],
    }),
    db.invitation.findMany({ where: { workspaceId, acceptedAt: null, expiresAt: { gt: now } }, orderBy: { createdAt: "desc" } }),
  ]);
  return { members, invites };
}

// Cria (ou renova) o convite e manda o e-mail. Devolve o token só para os testes; o link vai por e-mail.
export async function inviteMember(workspaceId: string, inviter: { id: string; name?: string | null }, rawEmail: unknown, access: MemberAccessInput, now = new Date()) {
  const email = normEmail(rawEmail);
  if (!EMAIL.test(email)) throw new TeamError("Informe um e-mail válido.");
  const { ws, limits } = await planOf(workspaceId);
  if (limits.maxTeamMembers <= 1) throw new TeamError(`A equipe faz parte do plano ${TIERS.AGENCY.label}.`);
  const already = await db.membership.findFirst({ where: { workspaceId, user: { email: { equals: email, mode: "insensitive" } } } });
  if (already) throw new TeamError("Essa pessoa já faz parte da equipe.");
  // Convite repetido para o mesmo e-mail substitui o anterior (não ocupa outra vaga).
  await db.invitation.deleteMany({ where: { workspaceId, email, acceptedAt: null } });
  const seats = await teamSeats(workspaceId, now);
  if (seats.used >= limits.maxTeamMembers)
    throw new TeamError(`Sua equipe já tem ${limits.maxTeamMembers} pessoas (contando convites pendentes), o limite do plano ${limits.label}.`);
  const clean = await cleanAccess(workspaceId, access);
  const token = crypto.randomBytes(24).toString("base64url");
  const expiresAt = new Date(now.getTime() + INVITE_DAYS * 86_400_000);
  const invitation = await db.invitation.create({
    data: { workspaceId, email, ...clean, tokenHash: hash(token), invitedById: inviter.id, expiresAt },
  });
  await onTeamInvite(email, inviter.name || "Uma pessoa", ws.name, ROLE_LABEL[clean.role], `${BASE_URL}/convite/${token}`, expiresAt);
  return { invitation, token };
}

export async function cancelInvitation(workspaceId: string, invitationId: string) {
  const { count } = await db.invitation.deleteMany({ where: { id: invitationId, workspaceId, acceptedAt: null } });
  if (!count) throw new TeamError("Convite não encontrado.");
}

// Convite pelo link: válido, não usado e dentro do prazo. Devolve também o nome da conta para a tela.
export async function findInvitation(token: string, now = new Date()) {
  if (!token || token.length > 100) return null;
  const inv = await db.invitation.findUnique({ where: { tokenHash: hash(token) }, include: { workspace: { select: { name: true } } } });
  if (!inv || inv.acceptedAt || inv.expiresAt <= now) return null;
  return inv;
}

// Aceita o convite com a conta logada (precisa ser o mesmo e-mail do convite).
export async function acceptInvitation(token: string, user: { id: string; email: string }, now = new Date()) {
  const inv = await findInvitation(token, now);
  if (!inv) throw new TeamError("Este convite não existe mais ou já venceu. Peça um novo a quem convidou você.");
  if (normEmail(user.email) !== inv.email)
    throw new TeamError(`Este convite foi enviado para ${inv.email}. Entre com essa conta para aceitar.`);
  const existing = await db.membership.findUnique({ where: { userId_workspaceId: { userId: user.id, workspaceId: inv.workspaceId } } });
  await db.$transaction(async (tx) => {
    await tx.invitation.update({ where: { id: inv.id }, data: { acceptedAt: now } });
    if (existing) return;
    await tx.membership.create({
      data: {
        userId: user.id, workspaceId: inv.workspaceId, role: inv.role, allCompanies: inv.allCompanies,
        companies: { create: inv.companyIds.map((companyId) => ({ companyId })) },
      },
    });
  });
  return inv.workspaceId;
}

async function memberOrThrow(workspaceId: string, membershipId: string) {
  const m = await db.membership.findFirst({ where: { id: membershipId, workspaceId } });
  if (!m) throw new TeamError("Pessoa não encontrada na equipe.");
  if (m.role === "OWNER") throw new TeamError("O dono da conta não pode ser alterado por aqui.");
  return m;
}

export async function updateMember(workspaceId: string, membershipId: string, access: MemberAccessInput) {
  await memberOrThrow(workspaceId, membershipId);
  const clean = await cleanAccess(workspaceId, access);
  await db.$transaction([
    db.membershipCompany.deleteMany({ where: { membershipId } }),
    db.membership.update({
      where: { id: membershipId },
      data: { role: clean.role, allCompanies: clean.allCompanies, companies: { create: clean.companyIds.map((companyId) => ({ companyId })) } },
    }),
  ]);
}

// Remove alguém da equipe. Os posts que a pessoa criou continuam (são da empresa).
export async function removeMember(workspaceId: string, membershipId: string) {
  const m = await memberOrThrow(workspaceId, membershipId);
  await db.membership.delete({ where: { id: m.id } });
  // Tokens do MCP que a pessoa criou nesta conta deixam de valer.
  await db.mcpToken.deleteMany({ where: { workspaceId, userId: m.userId } });
}

// A própria pessoa sai de uma equipe (não vale para a conta de que ela é dona).
export async function leaveWorkspace(userId: string, workspaceId: string) {
  const m = await db.membership.findUnique({ where: { userId_workspaceId: { userId, workspaceId } } });
  if (!m) throw new TeamError("Você não faz parte desta equipe.");
  if (m.role === "OWNER") throw new TeamError("O dono não pode sair da própria conta.");
  await removeMember(workspaceId, m.id);
}
