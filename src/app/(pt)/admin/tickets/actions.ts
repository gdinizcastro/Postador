"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { withQuery } from "@/lib/action-result";
import { logAdmin } from "@/lib/admin";
import { requireAdmin } from "@/lib/admin-session";
import { blockSender, deleteTicket, replyTicket, resendReply, setCopyTo, setTicketStatus, TicketError, unblockSender, unfilterTicket } from "@/lib/tickets";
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
  revalidatePath("/admin", "layout"); // atualiza o número ao lado de Tickets no menu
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

export async function blockSenderAction(form: FormData) {
  const { user } = await requireAdmin();
  const id = str(form, "ticketId");
  await run(`/admin/tickets/${id}`, async () => {
    const address = await blockSender(id, str(form, "scope") === "domain");
    await logAdmin(user.id, "bloquear remetente de ticket", id, address);
    return `${address} bloqueado. Os e-mails dele vão direto para Filtrados, sem aviso.`;
  }, "/admin/tickets");
}

export async function unfilterTicketAction(form: FormData) {
  await requireAdmin();
  const id = str(form, "ticketId");
  await run(`/admin/tickets/${id}`, async () => {
    await unfilterTicket(id);
    return "Ticket em Para responder. Os próximos e-mails deste endereço não serão filtrados.";
  });
}

export async function unblockSenderAction(form: FormData) {
  const { user } = await requireAdmin();
  const address = str(form, "address");
  await unblockSender(address);
  await logAdmin(user.id, "desbloquear remetente de ticket", null, address);
  redirect(withQuery("/admin/tickets", { lista: "filtrados", ok: `${address} desbloqueado.` }));
}
