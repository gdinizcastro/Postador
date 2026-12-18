// Avisos ao cliente (e-mails) e listas do Brevo quando algo muda na conta.
// Tudo aqui é "melhor esforço": uma falha no Brevo nunca derruba o cadastro, o webhook ou o worker.
import { db } from "./db";
import { sendEmail, setContactList, type Email } from "./email/brevo";
import { pixPaidEmail, pixRenewalEmail, proActivatedEmail, proEndedEmail, subscriptionCancelledEmail, teamInviteEmail, trialEndedEmail, trialEndingEmail, welcomeEmail } from "./email/templates";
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

// Lista "FREE" do Brevo = quem ainda não paga (em teste ou sem plano); "PAID" = assinantes.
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
    : to === "INACTIVE" ? (from === "TRIAL" ? trialEndedEmail(owner.name) : proEndedEmail(owner.name))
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
