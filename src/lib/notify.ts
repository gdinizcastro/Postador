// Avisos ao cliente (e-mails) e listas do Brevo quando algo muda na conta.
// Tudo aqui é "melhor esforço": uma falha no Brevo nunca derruba o cadastro, o webhook ou o worker.
import { adminEmails } from "./admin-emails";
import { db } from "./db";
import { approvalTemplate, sendWhatsAppTemplate, whatsappConfigured } from "./whatsapp";
import { sendEmail, setContactList, type Email } from "./email/brevo";
import { affiliatePaidEmail, affiliatePayoutsDueEmail, approvalDecisionEmail, approvalHeldEmail, approvalRequestEmail, confirmationHeldEmail, type ApprovalEmailKind, pixPaidEmail, pixRenewalEmail, proActivatedEmail, proEndedEmail, subscriptionCancelledEmail, teamInviteEmail, trialEndedEmail, trialEndingEmail, welcomeEmail, xCreditsEmail } from "./email/templates";
import type { Plan, PlanTier } from "@/generated/prisma/enums";

type Person = { email: string; name?: string | null };

async function safe(what: string, fn: () => Promise<unknown>) {
  try {
    await fn();
  } catch (e) {
    console.error(`[notify] falha em ${what}`, e);
  }
}

const mail = (to: Person, m: Omit<Email, "to">) => sendEmail({ to, ...m });

async function ownerOf(workspaceId: string): Promise<Person | null> {
  const m = await db.membership.findFirst({
    where: { workspaceId, role: "OWNER" },
    select: { user: { select: { email: true, name: true } } },
  });
  return m?.user ?? null;
}

// Lista "FREE" do Brevo = quem ainda não paga (em teste ou no plano Grátis); "PAID" = assinantes.
export async function onSignup(user: Person, trialEndsAt: Date) {
  await safe("lista do cadastro", () => setContactList(user, "FREE"));
  await safe("e-mail de boas-vindas", () => mail(user, welcomeEmail(user.name, trialEndsAt)));
}

export async function onPlanChanged(workspaceId: string, from: Plan, to: Plan) {
  if (from === to) return;
  const owner = await ownerOf(workspaceId);
  if (!owner) return;
  await safe("lista ao mudar de plano", () => setContactList(owner, to === "PRO" ? "PAID" : "FREE"));
  const ws = to === "PRO"
    ? await db.workspace.findUnique({ where: { id: workspaceId }, select: { tier: true, subscription: { select: { cycle: true } } } })
    : null;
  const email = to === "PRO" ? proActivatedEmail(owner.name, ws?.tier, ws?.subscription?.cycle)
    : to === "FREE" && from === "TRIAL" ? trialEndedEmail(owner.name)
    : to === "FREE" && from === "PRO" ? proEndedEmail(owner.name)
    : null; // PRO → TRIAL (cancelou dentro do período de teste): sem e-mail
  if (email) await safe("e-mail de mudança de plano", () => mail(owner, email));
}

export async function onTrialEndingSoon(workspaceId: string, endsAt: Date) {
  const owner = await ownerOf(workspaceId);
  if (!owner) return;
  await safe("e-mail de aviso do fim do teste", () => mail(owner, trialEndingEmail(owner.name, endsAt)));
}

export async function onSubscriptionCancelled(workspaceId: string, until: Date | null) {
  const owner = await ownerOf(workspaceId);
  if (!owner) return;
  const ws = await db.workspace.findUnique({ where: { id: workspaceId }, select: { tier: true } });
  await safe("e-mail de cancelamento", () => mail(owner, subscriptionCancelledEmail(owner.name, until, ws?.tier)));
}

// Pix aprovado: entra na lista de pagantes e recebe a confirmação com a data de vencimento.
// Créditos do X comprados (Pix) ou recarregados (cartão).
export async function onXCreditsAdded(workspaceId: string, credits: number, amount: number) {
  const owner = await ownerOf(workspaceId);
  if (owner) await safe("e-mail de créditos do X", () => mail(owner, xCreditsEmail(owner.name, credits, amount)));
}

export async function onPixPaid(workspaceId: string, from: Plan, paidUntil: Date, tier: PlanTier = "PRO", amount?: number) {
  const owner = await ownerOf(workspaceId);
  if (!owner) return;
  if (from !== "PRO") await safe("lista ao pagar Pix", () => setContactList(owner, "PAID"));
  await safe("e-mail de Pix aprovado", () => mail(owner, pixPaidEmail(owner.name, paidUntil, tier, amount)));
}

export async function onPixRenewalDue(workspaceId: string, paidUntil: Date) {
  const owner = await ownerOf(workspaceId);
  if (!owner) return;
  const ws = await db.workspace.findUnique({ where: { id: workspaceId }, select: { tier: true } });
  await safe("e-mail de renovação do Pix", () => mail(owner, pixRenewalEmail(owner.name, paidUntil, ws?.tier)));
}

// Convite para a equipe (plano Agência).
export async function onTeamInvite(email: string, inviter: string, workspaceName: string, roleLabel: string, url: string, expiresAt: Date) {
  await safe("e-mail de convite da equipe", () => mail({ email }, teamInviteEmail(inviter, workspaceName, roleLabel, url, expiresAt)));
}

// ---------- Aprovação dos posts (plano Agência) ----------

// Para o cliente: e-mail e, se o aprovador tem WhatsApp e a API está configurada, mensagem no WhatsApp.
export async function onApprovalRequest(to: { name: string; email: string | null; phone: string | null }, companyName: string, when: Date, url: string, kind: ApprovalEmailKind) {
  if (to.email) await safe("e-mail de aprovação", () => mail({ email: to.email!, name: to.name }, approvalRequestEmail(to.name, companyName, when, url, kind)));
  if (to.phone && whatsappConfigured()) {
    const token = url.split("/aprovar/")[1] ?? "";
    const whenText = when.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
    await safe("WhatsApp de aprovação", () => sendWhatsAppTemplate(to.phone!, approvalTemplate(kind, to.name, companyName, whenText, token)));
  }
}

// Quem da agência é avisado: dono, administradores e quem criou o post.
async function agencyOf(postId: string) {
  const post = await db.post.findUnique({ where: { id: postId }, select: { createdById: true, scheduledAt: true, company: { select: { name: true, workspaceId: true } } } });
  if (!post) return null;
  const members = await db.membership.findMany({
    where: { workspaceId: post.company.workspaceId, OR: [{ role: { in: ["OWNER", "ADMIN"] } }, { userId: post.createdById }] },
    select: { user: { select: { email: true, name: true } } },
  });
  const people = [...new Map(members.map((m) => [m.user.email, m.user])).values()];
  return { post, people };
}

export async function onApprovalDecision(postId: string, decision: "APPROVE" | "CHANGES", by: string, note: string | null, held: boolean) {
  const a = await agencyOf(postId);
  if (!a) return;
  const email = approvalDecisionEmail(a.post.company.name, decision === "APPROVE", by, note, held, a.post.scheduledAt);
  for (const p of a.people) await safe("e-mail da decisão do cliente", () => mail(p, email));
}

export async function onApprovalHeld(postId: string) {
  const a = await agencyOf(postId);
  if (!a) return;
  const email = approvalHeldEmail(a.post.company.name, a.post.scheduledAt);
  for (const p of a.people) await safe("e-mail de post retido", () => mail(p, email));
}

// TikTok pedido pela API ou pelo MCP que chegou na hora sem a confirmação da pessoa.
export async function onConfirmationHeld(postId: string) {
  const a = await agencyOf(postId);
  if (!a) return;
  const email = confirmationHeldEmail(a.post.company.name, postId);
  for (const p of a.people) await safe("e-mail de confirmação do TikTok", () => mail(p, email));
}

// ---------- Afiliados ----------

export async function onAffiliatePaid(to: Person, amount: number) {
  await safe("e-mail de comissão paga", () => mail(to, affiliatePaidEmail(to.name ?? "", amount)));
}

// Dia 10: um e-mail só para os administradores, com o total a pagar.
export async function onPayoutsClosed(count: number, total: number) {
  for (const email of adminEmails()) await safe("e-mail de pagamentos a afiliados", () => mail({ email }, affiliatePayoutsDueEmail(count, total)));
}
