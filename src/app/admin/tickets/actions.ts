"use server";

import { redirect } from "next/navigation";
import { withQuery } from "@/lib/action-result";
import { logAdmin } from "@/lib/admin";
import { requireAdmin } from "@/lib/admin-session";
import { deleteTicket, replyTicket, resendReply, setCopyTo, setTicketStatus, TicketError } from "@/lib/tickets";
import type { TicketSendState } from "@/generated/prisma/enums";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

// Roda a ação e volta com a mensagem: o texto devolvido vira ?ok=; TicketError vira ?erro=.
async function run(back: string, fn: () => Promise<string>, next = back): Promise<never> {
  let ok: string;
  try {
    ok = await fn();
  } catch (e) {
    if (e instanceof TicketError) redirect(withQuery(back, { erro: e.message }));
    console.error(`[tickets] falha no painel: ${(e as Error).name}`);
    redirect(withQuery(back, { erro: "Não foi possível concluir. Tente de novo." }));
  }
  redirect(withQuery(next, { ok }));
}

function sent(state: TicketSendState) {
  if (state === "SENT") return "Resposta enviada.";
  throw new TicketError(state === "UNKNOWN"
    ? "Não sabemos se a resposta saiu: o serviço de e-mail não respondeu. Ela ficou guardada, com o botão Enviar de novo."
    : "A resposta não foi enviada, mas ficou guardada. Use o botão Enviar de novo.");
}

export async function replyTicketAction(form: FormData) {
  const { user } = await requireAdmin();
  const id = str(form, "ticketId");
  await run(`/admin/tickets/${id}`, async () => {
    const state = await replyTicket(id, str(form, "html"));
    await logAdmin(user.id, "responder ticket", id);
    return sent(state);
  });
}

export async function resendReplyAction(form: FormData) {
  await requireAdmin();
  const id = str(form, "ticketId");
  await run(`/admin/tickets/${id}`, async () => sent(await resendReply(id, str(form, "messageId"))));
}

export async function setTicketStatusAction(form: FormData) {
  await requireAdmin();
  const id = str(form, "ticketId");
  const close = str(form, "status") === "CLOSED";
  await run(`/admin/tickets/${id}`, async () => {
    await setTicketStatus(id, close ? "CLOSED" : "OPEN");
    return close ? "Ticket resolvido." : "Ticket reaberto.";
  }, close ? "/admin/tickets" : undefined);
}

export async function deleteTicketAction(form: FormData) {
  const { user } = await requireAdmin();
  const id = str(form, "ticketId");
  await run(`/admin/tickets/${id}`, async () => {
    await deleteTicket(id);
    await logAdmin(user.id, "apagar ticket", id);
    return "Ticket apagado.";
  }, "/admin/tickets");
}

export async function setCopyToAction(form: FormData) {
  await requireAdmin();
  await run("/admin/tickets/email", async () => {
    await setCopyTo(str(form, "copyTo"));
    return "E-mail da cópia salvo. O código abaixo já está atualizado.";
  });
}
