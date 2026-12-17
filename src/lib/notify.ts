// Avisos ao cliente (e-mails) e listas do Brevo quando algo muda na conta.
// Tudo aqui é "melhor esforço": uma falha no Brevo nunca derruba o cadastro, o webhook ou o worker.
import { db } from "./db";
import { sendEmail, setContactList, type Email } from "./email/brevo";
import { backToFreeEmail, proActivatedEmail, subscriptionCancelledEmail, welcomeEmail } from "./email/templates";
import type { Plan } from "@/generated/prisma/enums";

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

export async function onSignup(user: Person) {
  await safe("lista do cadastro", () => setContactList(user, "FREE"));
  await safe("e-mail de boas-vindas", () => mail(user, welcomeEmail(user.name)));
}

export async function onPlanChanged(workspaceId: string, from: Plan, to: Plan) {
  if (from === to) return;
  const owner = await ownerOf(workspaceId);
  if (!owner) return;
  await safe("lista ao mudar de plano", () => setContactList(owner, to === "PRO" ? "PAID" : "FREE"));
  await safe("e-mail de mudança de plano", () => mail(owner, to === "PRO" ? proActivatedEmail(owner.name) : backToFreeEmail(owner.name)));
}

export async function onSubscriptionCancelled(workspaceId: string, until: Date | null) {
  const owner = await ownerOf(workspaceId);
  if (!owner) return;
  await safe("e-mail de cancelamento", () => mail(owner, subscriptionCancelledEmail(owner.name, until)));
}
