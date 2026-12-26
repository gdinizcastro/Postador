"use server";

import { redirect } from "next/navigation";
import { withQuery } from "@/lib/action-result";
import { disconnectCanva } from "@/lib/canva";
import { after } from "next/server";
import { getImpersonator, requireWorkspace } from "@/lib/session";
import { afterReceived, openPanelTicket, TicketError } from "@/lib/tickets";

// Desconecta a conta do Canva da pessoa (revoga o acesso no Canva e apaga os tokens).
export async function disconnectCanvaAction() {
  const { user } = await requireWorkspace();
  await disconnectCanva(user.id);
  redirect(withQuery("/app/conta", { ok: "Canva desconectado." }) + "#canva");
}

// Pedido de exclusão da conta (exigido pela Play Store para apps com cadastro): vira um chamado
// de suporte de prioridade alta; a equipe apaga tudo em até 7 dias, como em /exclusao-de-dados.
export async function requestAccountDeletionAction(form: FormData) {
  const ctx = await requireWorkspace();
  if (await getImpersonator()) redirect(withQuery("/app/conta", { erro: "Você está acessando a conta de um cliente. O pedido sairia no nome dele." }) + "#excluir");
  if (form.get("confirmo") !== "on") redirect(withQuery("/app/conta", { erro: "Marque a confirmação para pedir a exclusão." }) + "#excluir");
  let code: string;
  try {
    const ticket = await openPanelTicket(ctx, {
      subject: "Outro assunto",
      message: `EXCLUSÃO DE DADOS: pedido de exclusão da conta inteira feito pelo painel por ${ctx.user.email} (workspace ${ctx.workspace.name}).`,
    });
    code = ticket.code;
    after(() => afterReceived(ticket, { isNew: true, confirm: true }));
  } catch (e) {
    if (e instanceof TicketError) redirect(withQuery("/app/conta", { erro: e.message }) + "#excluir");
    throw e;
  }
  redirect(withQuery("/app/conta", { ok: `Pedido de exclusão recebido (protocolo ${code}). Você recebe a confirmação por e-mail.` }) + "#excluir");
}
