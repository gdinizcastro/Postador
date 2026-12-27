"use server";

import { after } from "next/server";
import { getImpersonator, requireWorkspace } from "@/lib/session";
import { afterReceived, openPanelTicket, TicketError } from "@/lib/tickets";
import type { TicketFormState } from "@/lib/tickets/shared";

// Botão "Suporte" do painel: a pessoa informa só o assunto e a mensagem; o resto vem da sessão.
export async function openPanelTicketAction(_prev: TicketFormState, form: FormData): Promise<TicketFormState> {
  const ctx = await requireWorkspace();
  if (await getImpersonator()) return { status: "error", message: "Você está acessando a conta de um cliente. O pedido sairia no nome dele." };
  try {
    const ticket = await openPanelTicket(ctx, { subject: String(form.get("subject") ?? ""), message: String(form.get("message") ?? "") });
    after(() => afterReceived(ticket, { isNew: true, confirm: true }));
    return { status: "ok", code: ticket.code };
  } catch (e) {
    if (e instanceof TicketError) return { status: "error", message: e.message };
    console.error(`[tickets] falha no pedido do painel: ${(e as Error).name}`);
    return { status: "error", message: "Não foi possível enviar agora. Tente de novo em instantes." };
  }
}
