// Tickets de suporte: todo pedido de ajuda (e-mail, site ou painel) vira uma conversa com protocolo.
import crypto from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import { z } from "zod";
import { adminEmails } from "../admin-emails";
import { db } from "../db";
import { BrevoError, brevoEnabled, deliverEmail, type Email } from "../email/brevo";
import { ticketNoticeEmail, ticketReceivedEmail, ticketReplyEmail } from "../email/templates";
import { env } from "../env";
import { limitsOf } from "../plans";
import { limitId, withinLimit } from "../rate-limit";
import type { Ticket, Workspace } from "@/generated/prisma/client";
import type { TicketSendState, TicketStatus } from "@/generated/prisma/enums";
import { cleanTicketHtml, htmlToText, ticketHtmlForEmail } from "./html";
import type { InboundEmail } from "./parse-email";
import { canBlockDomain, domainOf, MESSAGE_MAX, MESSAGE_MIN, REPLY_MAX, splitQuoted, TICKET_SUBJECTS } from "./shared";

// Erro esperado, com mensagem para a tela.
export class TicketError extends Error {}

const HOUR = 3600;
const DAY = 24 * HOUR;

// ---------- Protocolo ----------

// Sorteado (um número em sequência mostraria quantos tickets existem), sem 0, O, 1, I e L.
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
export const newCode = () => `PS-${Array.from({ length: 6 }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join("")}`;
const codesIn = (subject: string) => (subject.toUpperCase().match(/\bPS-[2-9A-HJKMNP-Z]{6}\b/g) ?? []).slice(0, 5);

const previewOf = (text: string) => splitQuoted(text).fresh.replace(/\s+/g, " ").slice(0, 200);

type NewTicket = Pick<Ticket, "name" | "email" | "subject" | "source"> & Partial<Pick<Ticket, "phone" | "high" | "status" | "account" | "userId" | "workspaceId">>;
type NewMessage = { text: string } & Partial<Pick<InboundEmail, "messageId" | "files" | "trusted" | "cut">>;

const isUniqueError = (e: unknown, field: string) => {
  const err = e as { code?: string; meta?: unknown };
  return err?.code === "P2002" && JSON.stringify(err.meta ?? {}).includes(field);
};

async function createTicket(data: NewTicket, message: NewMessage) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await db.ticket.create({
        data: { ...data, code: newCode(), preview: previewOf(message.text), messages: { create: { direction: "IN", ...message } } },
      });
    } catch (e) {
      if (attempt >= 4 || !isUniqueError(e, "code")) throw e;
    }
  }
}

// ---------- Formulários (site e painel) ----------

const message = z.string().trim()
  .min(MESSAGE_MIN, `Conte um pouco mais: a mensagem precisa ter pelo menos ${MESSAGE_MIN} letras.`)
  .max(MESSAGE_MAX, `A mensagem pode ter até ${MESSAGE_MAX.toLocaleString("pt-BR")} letras.`);
const subject = z.enum(TICKET_SUBJECTS, { error: "Escolha o assunto." });
const panelSchema = z.object({ subject, message });
const siteSchema = z.object({
  name: z.string().trim().min(2, "Informe seu nome.").max(120, "O nome está muito longo."),
  email: z.string().trim().toLowerCase().max(200, "Informe um e-mail válido.").pipe(z.email({ error: "Informe um e-mail válido." })),
  phone: z.string().trim().max(30, "Confira o número do WhatsApp.").regex(/^[\d\s()+.-]*$/, "Confira o número do WhatsApp.").transform((v) => v || null),
  subject,
  message,
});

function parse<T extends z.ZodType>(schema: T, input: unknown): z.output<T> {
  const r = schema.safeParse(input);
  if (!r.success) throw new TicketError(r.error.issues[0]?.message ?? "Confira os dados.");
  return r.data;
}

export async function openSiteTicket(input: Record<keyof z.input<typeof siteSchema>, unknown>, ip: string) {
  const { message: text, ...data } = parse(siteSchema, input);
  if (!(await withinLimit(`ticket:ip:${limitId(ip)}`, 3, 600)) || !(await withinLimit("ticket:site", 30, HOUR)))
    throw new TicketError(`Recebemos muitas mensagens em pouco tempo. Tente de novo daqui a pouco ou escreva para ${env.EMAIL_FROM}.`);
  return createTicket({ ...data, source: "SITE" }, { text });
}

// Nome, e-mail, conta e plano vêm da sessão; do navegador só valem o assunto e a mensagem.
export async function openPanelTicket(
  ctx: { user: { id: string; name: string; email: string }; workspace: Pick<Workspace, "id" | "name" | "plan" | "tier" | "trialEndsAt" | "aiTrialEndsAt" | "agencyTrialEndsAt"> },
  input: Record<keyof z.input<typeof panelSchema>, unknown>,
) {
  const { message: text, subject } = parse(panelSchema, input);
  if (!(await withinLimit(`ticket:conta:${ctx.workspace.id}`, 5, HOUR)))
    throw new TicketError("Você já mandou 5 pedidos na última hora. Para acrescentar algo, responda o e-mail de confirmação.");
  return createTicket({
    name: ctx.user.name || ctx.user.email, email: ctx.user.email.toLowerCase(), subject, source: "PANEL", high: true,
    account: `${ctx.workspace.name} · ${limitsOf(ctx.workspace).label}`, userId: ctx.user.id, workspaceId: ctx.workspace.id,
  }, { text });
}

// ---------- E-mail recebido ----------

// Regra para um remetente: o e-mail exato vale mais que o domínio (e o domínio cobre os subdomínios).
async function senderRule(email: string): Promise<"allow" | "block" | null> {
  const parts = domainOf(email).split(".");
  const domains = parts.slice(0, -1).map((_, i) => `@${parts.slice(i).join(".")}`);
  const rules = await db.ticketSender.findMany({ where: { address: { in: [email, ...domains] } } });
  const rule = [email, ...domains].map((a) => rules.find((r) => r.address === a)).find(Boolean);
  return rule ? (rule.allow ? "allow" : "block") : null;
}

// Quem já é cliente ou já conversou com a gente nunca é barrado como propaganda.
async function isKnown(email: string) {
  return !!(await db.user.findFirst({ where: { email }, select: { id: true } }))
    || !!(await db.ticket.findFirst({ where: { email, OR: [{ source: { not: "EMAIL" } }, { messages: { some: { direction: "OUT" } } }] }, select: { id: true } }));
}

// known = cliente, quem já conversou com a gente ou remetente liberado: só para eles gastamos e-mails do Brevo.
export type InboundResult = { kind: "new" | "message"; ticket: Ticket; known: boolean } | { kind: "ignored" | "duplicate" };

// Entra num ticket existente pelo protocolo no assunto ou pela conversa do e-mail, sempre exigindo o
// mesmo remetente: o protocolo sozinho não dá acesso à conversa.
async function findTicket(mail: InboundEmail) {
  const codes = codesIn(mail.subject);
  const byCode = codes.length ? await db.ticket.findFirst({ where: { code: { in: codes }, email: mail.from } }) : null;
  if (byCode || !mail.refs.length) return byCode;
  return db.ticket.findFirst({ where: { email: mail.from, messages: { some: { messageId: { in: mail.refs } } } }, orderBy: { lastAt: "desc" } });
}

export async function receiveEmail(mail: InboundEmail): Promise<InboundResult> {
  // Avisos do próprio sistema mandados para contato@ (ex.: lista de espera) não viram ticket: só a cópia segue.
  if (mail.from === env.EMAIL_FROM.toLowerCase()) return { kind: "ignored" };
  if (await db.ticketMessage.findUnique({ where: { messageId: mail.messageId }, select: { id: true } })) return { kind: "duplicate" };
  const msg = { text: mail.text, messageId: mail.messageId, files: mail.files, trusted: mail.trusted, cut: mail.cut };
  try {
    const [existing, rule] = await Promise.all([findTicket(mail), senderRule(mail.from)]);
    const known = rule === "allow" || (rule !== "block" && (await isKnown(mail.from)));
    if (!existing) {
      const filtered = rule === "block" || (mail.bulk && !known);
      return { kind: "new", known, ticket: await createTicket({ name: mail.name, email: mail.from, subject: mail.subject, source: "EMAIL", status: filtered ? "FILTERED" : "OPEN" }, msg) };
    }
    const ticket = await db.ticket.update({
      where: { id: existing.id },
      data: {
        messages: { create: { direction: "IN", ...msg } }, lastAt: new Date(), preview: previewOf(mail.text),
        // "Estou de férias" não reabre a conversa.
        ...(rule === "block" ? { status: "FILTERED" as const } : mail.auto ? {} : { status: "OPEN" as const }),
      },
    });
    return { kind: "message", ticket, known };
  } catch (e) {
    if (isUniqueError(e, "messageId")) return { kind: "duplicate" }; // duas entregas ao mesmo tempo
    throw e;
  }
}

// ---------- Avisos e confirmação automática ----------

const statusOf = (e: unknown) => (e instanceof BrevoError ? `HTTP ${e.status}` : (e as Error)?.name ?? "erro");

// Registros só com a situação do erro: nunca endereço nem conteúdo.
async function quietly(what: string, fn: () => Promise<unknown>) {
  try {
    await fn();
  } catch (e) {
    console.error(`[tickets] falha em ${what}: ${statusOf(e)}`);
  }
}

// Depois de guardar: avisa os administradores e, em ticket novo, confirma para a pessoa.
// confirm = false para resposta automática, lista ou remetente não confirmado (evita laço de e-mails).
export async function afterReceived(ticket: Ticket, { isNew, confirm }: { isNew: boolean; confirm: boolean }) {
  if (!brevoEnabled() || ticket.status === "FILTERED") return;
  await quietly("aviso de ticket", async () => {
    if (!(await withinLimit("ticket:avisos", 20, HOUR))) return;
    const to = adminEmails();
    for (const email of to.length ? to : [env.EMAIL_FROM]) await quietly("aviso de ticket", () => deliverEmail({ to: { email }, ...ticketNoticeEmail(ticket, isNew) }));
  });
  if (!isNew || !confirm || ticket.email.endsWith(`@${env.EMAIL_FROM.split("@")[1].toLowerCase()}`)) return;
  await quietly("confirmação de ticket", async () => {
    if (!(await withinLimit(`ticket:confirmacao:${limitId(ticket.email)}`, 1, DAY)) || !(await withinLimit("ticket:confirmacoes", 50, DAY))) return;
    await deliverEmail({ to: { email: ticket.email, name: ticket.name }, ...ticketReceivedEmail(ticket.name, ticket.code) });
  });
}

// ---------- Resposta ----------

export const RETRY_DELAYS_MS = [1000, 3000];
// Envio parado há mais tempo que isso = o servidor caiu no meio; não sabemos se saiu.
const STUCK_MS = 2 * 60_000;

export function sendStateOf(m: { state: TicketSendState | null; stateAt: Date | null }, now = Date.now()): TicketSendState | null {
  return m.state === "SENDING" && now - (m.stateAt?.getTime() ?? 0) > STUCK_MS ? "UNKNOWN" : m.state;
}

// Até 3 tentativas, só quando a falha é temporária (sem resposta, 429 ou 5xx). A mesma chave em todas
// evita e-mail repetido.
async function deliverWithRetry(mail: Email): Promise<{ state: TicketSendState; messageId: string | null }> {
  if (!brevoEnabled()) return { state: "FAILED", messageId: null };
  const key = crypto.randomUUID();
  let unanswered = false;
  for (let attempt = 0; ; attempt++) {
    try {
      return { state: "SENT", messageId: await deliverEmail(mail, key) };
    } catch (e) {
      console.error(`[tickets] resposta não enviada (tentativa ${attempt + 1}): ${statusOf(e)}`);
      const status = e instanceof BrevoError ? e.status : null;
      unanswered ||= status === null;
      const temporary = status === null || status === 429 || status >= 500;
      if (!temporary || attempt >= RETRY_DELAYS_MS.length) return { state: unanswered ? "UNKNOWN" : "FAILED", messageId: null };
      await sleep(RETRY_DELAYS_MS[attempt]);
    }
  }
}

async function deliverReply(messageId: string): Promise<TicketSendState> {
  const m = await db.ticketMessage.findUniqueOrThrow({ where: { id: messageId }, include: { ticket: true } });
  const { ticket } = m;
  const r = await deliverWithRetry({ to: { email: ticket.email, name: ticket.name }, ...ticketReplyEmail(ticket, ticketHtmlForEmail(m.html ?? ""), m.text) });
  await db.ticketMessage.update({ where: { id: m.id }, data: { state: r.state, ...(r.messageId ? { messageId: r.messageId } : {}) } });
  if (r.state === "SENT") {
    // Se a pessoa escreveu enquanto a resposta saía, o ticket continua em "Para responder".
    await db.ticket.updateMany({
      where: { id: ticket.id, messages: { none: { direction: "IN", createdAt: { gt: m.stateAt ?? m.createdAt } } } },
      data: { status: "ANSWERED", lastAt: new Date(), preview: previewOf(m.text) },
    });
  }
  return r.state;
}

export async function replyTicket(ticketId: string, rawHtml: string) {
  if (rawHtml.length > 100_000) throw new TicketError("A resposta está grande demais.");
  const html = cleanTicketHtml(rawHtml);
  const text = htmlToText(html);
  if (!text) throw new TicketError("Escreva a resposta.");
  if (text.length > REPLY_MAX) throw new TicketError(`A resposta pode ter até ${REPLY_MAX.toLocaleString("pt-BR")} letras (tem ${text.length.toLocaleString("pt-BR")}).`);
  if (!(await db.ticket.findUnique({ where: { id: ticketId }, select: { id: true } }))) throw new TicketError("Ticket não encontrado.");
  const m = await db.ticketMessage.create({ data: { ticketId, direction: "OUT", text, html, state: "SENDING", stateAt: new Date() } });
  return deliverReply(m.id);
}

// "Enviar de novo": só para o que falhou ou ficou sem confirmação. Dois cliques não mandam duas vezes.
export async function resendReply(ticketId: string, messageId: string) {
  const { count } = await db.ticketMessage.updateMany({
    where: {
      id: messageId, ticketId, direction: "OUT",
      OR: [{ state: { in: ["FAILED", "UNKNOWN"] } }, { state: "SENDING", stateAt: { lt: new Date(Date.now() - STUCK_MS) } }],
    },
    data: { state: "SENDING", stateAt: new Date() },
  });
  if (!count) throw new TicketError("Esta resposta já foi enviada ou está saindo agora.");
  return deliverReply(messageId);
}

// ---------- Administração ----------

export const LIST_MAX = 200;

export async function listTickets(status: TicketStatus) {
  const [groups, tickets] = await Promise.all([
    db.ticket.groupBy({ by: ["status"], _count: true }),
    db.ticket.findMany({ where: { status }, orderBy: status === "OPEN" ? [{ high: "desc" }, { lastAt: "asc" }] : { lastAt: "desc" }, take: LIST_MAX }),
  ]);
  const counts: Record<TicketStatus, number> = { OPEN: 0, ANSWERED: 0, CLOSED: 0, FILTERED: 0 };
  for (const g of groups) counts[g.status] = g._count;
  return { counts, tickets };
}

export const countOpenTickets = () => db.ticket.count({ where: { status: "OPEN" } });

export async function getTicket(id: string) {
  const ticket = await db.ticket.findUnique({ where: { id }, include: { messages: { orderBy: { createdAt: "asc" } } } });
  if (!ticket) return null;
  // Quem escreveu por e-mail ou pelo site pode já ser cliente: link para a conta.
  const user = await db.user.findFirst({ where: ticket.userId ? { id: ticket.userId } : { email: ticket.email }, select: { id: true } });
  return { ...ticket, clientId: user?.id ?? null };
}

export async function setTicketStatus(id: string, status: "OPEN" | "CLOSED") {
  const { count } = await db.ticket.updateMany({ where: { id }, data: { status } });
  if (!count) throw new TicketError("Ticket não encontrado.");
}

export async function deleteTicket(id: string) {
  const { count } = await db.ticket.deleteMany({ where: { id } });
  if (!count) throw new TicketError("Ticket não encontrado.");
}

// ---------- Filtro de propaganda ----------

export const FILTERED_DAYS = 30;

// Bloqueia o remetente (ou o domínio inteiro): os e-mails dele, inclusive os que já estão aqui, vão para Filtrados.
export async function blockSender(ticketId: string, wholeDomain: boolean) {
  const ticket = await db.ticket.findUnique({ where: { id: ticketId }, select: { email: true } });
  if (!ticket) throw new TicketError("Ticket não encontrado.");
  const domain = domainOf(ticket.email);
  if (wholeDomain && !canBlockDomain(ticket.email)) throw new TicketError(`Muita gente usa ${domain}. Bloqueie só este e-mail.`);
  const address = wholeDomain ? `@${domain}` : ticket.email;
  await db.$transaction([
    // Uma liberação antiga deste e-mail valeria mais que o bloqueio do domínio.
    db.ticketSender.deleteMany({ where: { address: ticket.email } }),
    db.ticketSender.upsert({ where: { address }, create: { address, allow: false }, update: { allow: false } }),
    db.ticket.updateMany({
      where: { source: "EMAIL", status: "OPEN", ...(wholeDomain ? { OR: [{ email: { endsWith: `@${domain}` } }, { email: { endsWith: `.${domain}` } }] } : { email: ticket.email }) },
      data: { status: "FILTERED" },
    }),
    db.ticket.update({ where: { id: ticketId }, data: { status: "FILTERED" } }),
  ]);
  return address;
}

// "Não é propaganda": devolve o ticket e libera o e-mail daqui em diante.
export async function unfilterTicket(ticketId: string) {
  const ticket = await db.ticket.findUnique({ where: { id: ticketId }, select: { email: true } });
  if (!ticket) throw new TicketError("Ticket não encontrado.");
  await db.$transaction([
    db.ticketSender.upsert({ where: { address: ticket.email }, create: { address: ticket.email, allow: true }, update: { allow: true } }),
    db.ticket.update({ where: { id: ticketId }, data: { status: "OPEN" } }),
  ]);
}

export const listBlockedSenders = () => db.ticketSender.findMany({ where: { allow: false }, orderBy: { createdAt: "desc" } });

export async function unblockSender(address: string) {
  await db.ticketSender.deleteMany({ where: { address, allow: false } });
}

// Chamado pelo worker de hora em hora.
export async function cleanupFilteredTickets(now = new Date()) {
  const { count } = await db.ticket.deleteMany({ where: { status: "FILTERED", lastAt: { lt: new Date(now.getTime() - FILTERED_DAYS * 86_400_000) } } });
  return count;
}

// ---------- Configuração da entrada de e-mails ----------

export async function getTicketSettings() {
  const rows = await db.ticketSetting.findMany();
  const get = (key: string) => rows.find((r) => r.key === key)?.value ?? null;
  const last = get("lastInboundAt");
  return { copyTo: get("copyTo"), lastInboundAt: last ? new Date(last) : null };
}

const setSetting = (key: string, value: string) => db.ticketSetting.upsert({ where: { key }, create: { key, value }, update: { value } });

export async function setCopyTo(raw: string) {
  const email = parse(z.string().trim().toLowerCase().pipe(z.email({ error: "Informe um e-mail válido." })), raw);
  if (email === env.EMAIL_FROM.toLowerCase()) throw new TicketError(`A cópia precisa ir para outro e-mail: ${env.EMAIL_FROM} é o endereço que recebe os tickets.`);
  await setSetting("copyTo", email);
}

export const markInbound = () => setSetting("lastInboundAt", new Date().toISOString());
