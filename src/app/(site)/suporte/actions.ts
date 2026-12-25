"use server";

import { headers } from "next/headers";
import { after } from "next/server";
import { afterReceived, openSiteTicket, TicketError } from "@/lib/tickets";
import type { TicketFormState } from "@/lib/tickets/shared";

// Formulário de contato do site. Campo "website" é armadilha para robôs (fica escondido): responde "ok" e não guarda nada.
export async function openSiteTicketAction(_prev: TicketFormState, form: FormData): Promise<TicketFormState> {
  if (String(form.get("website") ?? "")) return { status: "ok", code: null };
  const str = (k: string) => String(form.get(k) ?? "");
  // O Caddy preenche o X-Forwarded-For com o endereço de quem acessou.
  const ip = (await headers()).get("x-forwarded-for")?.split(",").at(-1)?.trim() || "desconhecido";
  try {
    const ticket = await openSiteTicket({ name: str("name"), email: str("email"), phone: str("phone"), subject: str("subject"), message: str("message") }, ip);
    after(() => afterReceived(ticket, { isNew: true, confirm: true }));
    return { status: "ok", code: ticket.code };
  } catch (e) {
    if (e instanceof TicketError) return { status: "error", message: e.message };
    console.error(`[tickets] falha no formulário do site: ${(e as Error).name}`);
    return { status: "error", message: "Não foi possível enviar agora. Tente de novo em instantes." };
  }
}
