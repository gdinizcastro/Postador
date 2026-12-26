// E-mails e listas do Brevo: API mockada (nada sai para a internet). Precisa de PostgreSQL.
import assert from "node:assert/strict";
import { after, afterEach, beforeEach, test } from "node:test";
import { applyPreapproval, expireEndedSubscriptions, expireTrials, sendTrialReminders } from "@/lib/billing";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { sendEmail } from "@/lib/email/brevo";
import type { Preapproval } from "@/lib/mercadopago";
import { onPixPaid, onPixRenewalDue, onSignup } from "@/lib/notify";
import { cleanup, mockFetch, restoreFetch, seedWorkspace } from "./helpers";

const DAY = 86_400_000;
type Sent = { url: string; body: Record<string, unknown> };

function mockBrevo(status = 201) {
  const sent: Sent[] = [];
  mockFetch([
    [/api\.brevo\.com/, (url, init) => {
      sent.push({ url, body: JSON.parse(String(init?.body)) });
      return new Response("{}", { status });
    }],
  ]);
  return sent;
}

beforeEach(() => {
  env.BREVO_API_KEY = "brevo-teste";
  env.BREVO_LIST_FREE_ID = 11;
  env.BREVO_LIST_PAID_ID = 22;
});
afterEach(() => {
  restoreFetch();
  env.BREVO_API_KEY = undefined;
});
after(async () => {
  await cleanup();
  await db.$disconnect();
});

test("sem BREVO_API_KEY nada é enviado", async () => {
  env.BREVO_API_KEY = undefined;
  const sent = mockBrevo();
  assert.equal(await sendEmail({ to: { email: "a@b.c" }, subject: "x", html: "x", text: "x" }), false);
  assert.equal(sent.length, 0);
});

test("cadastro: entra na lista Clientes grátis e recebe boas-vindas com a data do fim do teste", async () => {
  const sent = mockBrevo();
  await onSignup({ email: "novo@teste.local", name: "Maria Silva" }, new Date("2026-12-31T15:00:00Z"));
  const contact = sent.find((s) => s.url.endsWith("/contacts"))!;
  assert.deepEqual(contact.body.listIds, [11]);
  assert.deepEqual(contact.body.unlinkListIds, [22]);
  assert.deepEqual(contact.body.attributes, { FIRSTNAME: "Maria" });
  const mail = sent.find((s) => s.url.endsWith("/smtp/email"))!;
  assert.match(String(mail.body.subject), /Boas-vindas/);
  assert.match(String(mail.body.htmlContent), /Olá, Maria!/);
  assert.match(String(mail.body.htmlContent), /31\/12\/2026/);
  assert.match(String(mail.body.htmlContent), /Não pedimos cartão/);
});

test("falha do Brevo não derruba o cadastro", async () => {
  mockBrevo(500);
  await onSignup({ email: "novo@teste.local", name: null }, new Date());
});

const pre = (workspaceId: string, over: Partial<Preapproval> = {}): Preapproval => ({
  id: `${workspaceId}-pre`, status: "authorized", external_reference: workspaceId, init_point: "https://mp/checkout",
  next_payment_date: new Date(Date.now() + 30 * DAY).toISOString(), ...over,
});

test("assinou o Pro: vai para Clientes pagantes e recebe confirmação; renovação não repete", async () => {
  const { workspace, user } = await seedWorkspace({ plan: "TRIAL" });
  const sent = mockBrevo();
  await applyPreapproval(pre(workspace.id));
  const contact = sent.find((s) => s.url.endsWith("/contacts"))!;
  assert.equal(contact.body.email, user.email);
  assert.deepEqual(contact.body.listIds, [22]);
  assert.deepEqual(contact.body.unlinkListIds, [11]);
  assert.ok(sent.some((s) => /Pro está ativo/.test(String(s.body.subject))));

  sent.length = 0;
  await applyPreapproval(pre(workspace.id));
  assert.equal(sent.length, 0);
});

test("cancelou: avisa a data; ao expirar volta para Clientes grátis e vai para o plano Grátis", async () => {
  const { workspace } = await seedWorkspace({ plan: "INACTIVE" });
  mockBrevo();
  await applyPreapproval(pre(workspace.id));
  let sent = mockBrevo();
  await applyPreapproval(pre(workspace.id, { status: "cancelled" }));
  assert.equal(sent.length, 1);
  assert.match(String(sent[0].body.subject), /cancelada/);

  await db.subscription.update({ where: { workspaceId: workspace.id }, data: { currentPeriodEnd: new Date(Date.now() - 1000) } });
  sent = mockBrevo();
  await expireEndedSubscriptions();
  assert.deepEqual(sent.find((s) => s.url.endsWith("/contacts"))!.body.listIds, [11]);
  assert.ok(sent.some((s) => /Pro terminou/.test(String(s.body.subject))));
});

test("teste grátis: aviso 3 dias antes e e-mail quando acaba", async () => {
  const { workspace } = await seedWorkspace({ plan: "TRIAL", trialEndsAt: new Date(Date.now() + 2 * DAY) });
  let sent = mockBrevo();
  await sendTrialReminders();
  assert.ok(sent.some((s) => /acaba em breve/.test(String(s.body.subject))));

  await db.workspace.update({ where: { id: workspace.id }, data: { trialEndsAt: new Date(Date.now() - 1000) } });
  sent = mockBrevo();
  await expireTrials();
  assert.ok(sent.some((s) => /teste grátis do Postador terminou/.test(String(s.body.subject))));
  assert.deepEqual(sent.find((s) => s.url.endsWith("/contacts"))!.body.listIds, [11]);
});

test("Pix: confirmação com a data e aviso de renovação com link para pagar", async () => {
  const { workspace } = await seedWorkspace({ plan: "TRIAL" });
  const until = new Date("2027-01-20T15:00:00Z");
  let sent = mockBrevo();
  await onPixPaid(workspace.id, "TRIAL", until);
  assert.deepEqual(sent.find((s) => s.url.endsWith("/contacts"))!.body.listIds, [22]);
  assert.match(String(sent.find((s) => s.url.endsWith("/smtp/email"))!.body.htmlContent), /20\/01\/2027/);

  sent = mockBrevo();
  await onPixRenewalDue(workspace.id, until);
  const mail = sent.find((s) => s.url.endsWith("/smtp/email"))!;
  assert.match(String(mail.body.subject), /renove com Pix/);
  assert.match(String(mail.body.htmlContent), /\/app\/checkout\?metodo=pix/);
});
