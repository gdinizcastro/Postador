"use server";

import { redirect } from "next/navigation";
import { withQuery } from "@/lib/action-result";
import { ApprovalError, decideApproval } from "@/lib/approvals";

// Decisão do cliente pelo link (sem login: o token do link é a autorização).
export async function decideAction(form: FormData) {
  const token = String(form.get("token") ?? "");
  const decision = form.get("decision") === "CHANGES" ? "CHANGES" : "APPROVE";
  const page = `/aprovar/${encodeURIComponent(token)}`;
  try {
    await decideApproval(token, decision, form.get("note"));
  } catch (e) {
    if (e instanceof ApprovalError) redirect(withQuery(page, { erro: e.message }));
    throw e;
  }
  redirect(withQuery(page, { ok: decision === "APPROVE" ? "Obrigado! O post foi aprovado." : "Obrigado! A agência recebeu seu pedido de ajuste." }));
}
