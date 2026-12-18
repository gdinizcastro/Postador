// Aprovação dos posts pelo cliente (plano Agência). Decisões do Gustavo (18/12/2026):
// - ligada por empresa, com um ou mais aprovadores do cliente (nome, e-mail, WhatsApp), sem login;
// - lembrete ao cliente 24 h e 2 h antes, se ainda não aprovou;
// - sem aprovação até a hora marcada, o post fica retido (não publica) e a agência é avisada;
// - aprovado depois de retido: a agência escolhe a nova data (Tentar de novo ou agendar).
import crypto from "node:crypto";
import { MAX_APPROVERS } from "./approvals-shared";
import { decrypt, encrypt } from "./crypto";
import { db } from "./db";
import { BASE_URL } from "./env";
import { LimitError } from "./limits";
import { onApprovalDecision, onApprovalHeld, onApprovalRequest } from "./notify";
import { limitsOf, PLAN_SELECT } from "./plans";

export class ApprovalError extends LimitError {
  constructor(message: string) {
    super(message);
    this.name = "ApprovalError";
  }
}

export const APPROVAL_HELD_MESSAGE =
  "Não publicado: o cliente não aprovou a tempo. Quando ele aprovar, escolha a nova data (ou clique em Tentar de novo para publicar agora).";
export const APPROVAL_WAITING_MESSAGE = "Esta publicação está esperando a aprovação do cliente.";
// Antecedência mínima para pedir aprovação (publicar "agora" não dá tempo de o cliente ver).
export const APPROVAL_MIN_MINUTES = 15;
export { MAX_APPROVERS };

const hash = (token: string) => crypto.createHash("sha256").update(token).digest("hex");
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const approvalUrl = (token: string) => `${BASE_URL}/aprovar/${token}`;

// A empresa pede aprovação? Só vale no plano que inclui aprovações (Agência e o teste dele).
export async function companyNeedsApproval(companyId: string) {
  const c = await db.company.findUnique({
    where: { id: companyId },
    select: { approvalEnabled: true, workspace: { select: PLAN_SELECT }, _count: { select: { approvers: true } } },
  });
  return !!c && c.approvalEnabled && limitsOf(c.workspace).approvals ? { approvers: c._count.approvers } : null;
}

// ---------- Configuração por empresa (tela Empresas) ----------

async function companyOf(workspaceId: string, companyId: string) {
  const c = await db.company.findFirst({ where: { id: companyId, workspaceId }, include: { workspace: { select: PLAN_SELECT } } });
  if (!c) throw new ApprovalError("Empresa não encontrada.");
  return c;
}

export async function setApprovalEnabled(workspaceId: string, companyId: string, enabled: boolean) {
  const c = await companyOf(workspaceId, companyId);
  if (enabled && !limitsOf(c.workspace).approvals) throw new ApprovalError("A aprovação pelo cliente faz parte do plano Agência.");
  if (enabled && !(await db.approver.count({ where: { companyId } }))) throw new ApprovalError("Cadastre pelo menos um aprovador antes de ligar a aprovação.");
  await db.company.update({ where: { id: companyId }, data: { approvalEnabled: enabled } });
}

export function normalizePhone(raw: unknown): string | null {
  const digits = String(raw ?? "").replace(/\D/g, "");
  if (!digits) return null;
  // Número brasileiro sem DDI (10 ou 11 dígitos): acrescenta o 55.
  const full = digits.length === 10 || digits.length === 11 ? `55${digits}` : digits;
  if (full.length < 12 || full.length > 15) throw new ApprovalError("WhatsApp inválido. Use DDD + número, ex.: (11) 99999-8888.");
  return full;
}

export async function addApprover(workspaceId: string, companyId: string, input: { name: unknown; email: unknown; phone: unknown }) {
  const c = await companyOf(workspaceId, companyId);
  if (!limitsOf(c.workspace).approvals) throw new ApprovalError("A aprovação pelo cliente faz parte do plano Agência.");
  const name = String(input.name ?? "").replace(/\s+/g, " ").trim();
  if (name.length < 2 || name.length > 80) throw new ApprovalError("Informe o nome do aprovador.");
  const email = String(input.email ?? "").trim().toLowerCase() || null;
  if (email && !EMAIL.test(email)) throw new ApprovalError("E-mail do aprovador inválido.");
  const phone = normalizePhone(input.phone);
  if (!email && !phone) throw new ApprovalError("Informe o e-mail ou o WhatsApp do aprovador.");
  if ((await db.approver.count({ where: { companyId } })) >= MAX_APPROVERS)
    throw new ApprovalError(`Cada empresa pode ter até ${MAX_APPROVERS} aprovadores.`);
  return db.approver.create({ data: { companyId, name, email, phone } });
}

export async function removeApprover(workspaceId: string, approverId: string) {
  const a = await db.approver.findFirst({ where: { id: approverId, company: { workspaceId } } });
  if (!a) throw new ApprovalError("Aprovador não encontrado.");
  await db.approver.delete({ where: { id: a.id } });
  // Sem aprovador, a aprovação desliga (senão nenhum post sairia).
  if (!(await db.approver.count({ where: { companyId: a.companyId } })))
    await db.company.update({ where: { id: a.companyId }, data: { approvalEnabled: false } });
}

// ---------- Pedido de aprovação ----------

// Manda (ou manda de novo) o pedido para todos os aprovadores da empresa. Links antigos deixam de valer.
export async function requestApproval(postId: string, now = new Date()) {
  const post = await db.post.findUniqueOrThrow({ where: { id: postId }, include: { company: { include: { approvers: true } } } });
  const approvers = post.company.approvers;
  if (!approvers.length) throw new ApprovalError("Cadastre um aprovador para esta empresa na tela Empresas.");
  const links = approvers.map((a) => ({ a, token: crypto.randomBytes(24).toString("base64url") }));
  await db.$transaction([
    db.postApproval.deleteMany({ where: { postId } }),
    db.postApproval.createMany({
      data: links.map(({ a, token }) => ({ postId, approverName: a.name, email: a.email, phone: a.phone, tokenHash: hash(token), tokenEnc: encrypt(token) })),
    }),
    db.post.update({
      where: { id: postId },
      data: { approvalStatus: "PENDING", approvalRequestedAt: now, approvalRemindersSent: 0, approvalBy: null, approvalAt: null, approvalNote: null, approvalHeldNotified: false },
    }),
  ]);
  for (const { a, token } of links)
    await onApprovalRequest({ name: a.name, email: a.email, phone: a.phone }, post.company.name, post.scheduledAt, approvalUrl(token), "request");
  return links.map((l) => l.token); // só para os testes
}

// Pedido feito pela agência na tela (reenviar depois de ajustar). Confere o workspace.
export async function resendApproval(workspaceId: string, postId: string) {
  const post = await db.post.findFirst({ where: { id: postId, company: { workspaceId } } });
  if (!post) throw new ApprovalError("Publicação não encontrada.");
  if (post.approvalStatus === "NONE") throw new ApprovalError("Esta publicação não pede aprovação.");
  if (post.status === "DONE" || post.status === "PUBLISHING") throw new ApprovalError("Esta publicação já saiu.");
  await requestApproval(post.id);
}

// Link do cliente: aprovação + post (para a página pública de aprovação).
export async function findApproval(token: string) {
  if (!token || token.length > 100) return null;
  return db.postApproval.findUnique({
    where: { tokenHash: hash(token) },
    include: {
      post: {
        include: {
          media: { select: { kind: true, fileName: true, expiredAt: true } },
          company: { select: { name: true, workspace: { select: { name: true } } } },
          targets: { include: { socialAccount: { select: { platform: true, name: true } } } },
        },
      },
    },
  });
}

export type Decision = "APPROVE" | "CHANGES";

// Decisão do cliente. Vale enquanto o post não saiu; a última decisão vale.
export async function decideApproval(token: string, decision: Decision, rawNote: unknown, now = new Date()) {
  const ap = await findApproval(token);
  if (!ap) throw new ApprovalError("Este link de aprovação não vale mais. Peça um novo à agência.");
  const post = ap.post;
  if (post.status === "DONE" || post.status === "PUBLISHING" || post.status === "PARTIAL")
    throw new ApprovalError("Esta publicação já foi publicada.");
  const note = String(rawNote ?? "").trim().slice(0, 1000) || null;
  if (decision === "CHANGES" && !note) throw new ApprovalError("Conte o que precisa mudar.");
  // Já retido na hora marcada: a aprovação fica registrada e a agência escolhe a nova data.
  const held = post.status === "FAILED";
  await db.post.update({
    where: { id: post.id },
    data: { approvalStatus: decision === "APPROVE" ? "APPROVED" : "CHANGES_REQUESTED", approvalBy: ap.approverName, approvalAt: now, approvalNote: decision === "CHANGES" ? note : null },
  });
  await onApprovalDecision(post.id, decision, ap.approverName, note, held);
  return { held };
}

// Na hora de publicar: sem aprovação, o post fica retido. Avisa a agência uma vez.
export async function notifyHeld(postId: string) {
  const { count } = await db.post.updateMany({ where: { id: postId, approvalHeldNotified: false }, data: { approvalHeldNotified: true } });
  if (count) await onApprovalHeld(postId);
}

export const isWaitingApproval = (s: string) => s === "PENDING" || s === "CHANGES_REQUESTED";

// Worker (a cada 5 min): lembretes ao cliente 24 h e 2 h antes, se ainda não aprovou.
// Pedido feito já dentro da janela (ex.: post marcado para daqui a 10 h) não gera o aviso de 24 h.
export async function sendApprovalReminders(now = new Date()) {
  const H = 3_600_000;
  const posts = await db.post.findMany({
    where: { status: "SCHEDULED", approvalStatus: "PENDING", approvalRemindersSent: { lt: 2 }, scheduledAt: { gt: now, lte: new Date(now.getTime() + 24 * H) } },
    include: { approvals: true, company: { select: { name: true } } },
  });
  let sent = 0;
  for (const p of posts) {
    const left = p.scheduledAt.getTime() - now.getTime();
    const stage = left <= 2 * H ? 2 : 1;
    if (p.approvalRemindersSent >= stage) continue;
    const requested = p.approvalRequestedAt?.getTime() ?? 0;
    // Só lembra se o pedido saiu antes da janela deste lembrete (senão o cliente acabou de receber).
    const windowStart = p.scheduledAt.getTime() - (stage === 2 ? 2 : 24) * H;
    const { count } = await db.post.updateMany({ where: { id: p.id, approvalRemindersSent: p.approvalRemindersSent }, data: { approvalRemindersSent: stage } });
    if (!count || requested >= windowStart) continue;
    for (const a of p.approvals)
      await onApprovalRequest({ name: a.approverName, email: a.email, phone: a.phone }, p.company.name, p.scheduledAt, approvalUrl(decrypt(a.tokenEnc)), stage === 2 ? "reminder2h" : "reminder24h");
    sent++;
  }
  return sent;
}
