"use server";

import { redirect } from "next/navigation";
import { withQuery } from "@/lib/action-result";
import { applyPreapproval } from "@/lib/billing";
import { db } from "@/lib/db";
import { cancelPreapproval, createProSubscription, MercadoPagoError } from "@/lib/mercadopago";
import { requireWorkspace } from "@/lib/session";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const fail = (erro: string): never => redirect(withQuery("/app/plano", { erro }));

export async function subscribePro(form: FormData) {
  const { user, workspace, role } = await requireWorkspace();
  if (role !== "OWNER") fail("Só o dono da conta pode assinar.");
  const payerEmail = String(form.get("payerEmail") ?? user.email).trim().toLowerCase();
  if (!EMAIL.test(payerEmail)) fail("Informe o e-mail da sua conta Mercado Pago.");

  const sub = await db.subscription.findUnique({ where: { workspaceId: workspace.id } });
  if (sub?.status === "AUTHORIZED") fail("Sua assinatura Pro já está ativa.");

  // Quem cancelou mas ainda tem dias pagos só começa a pagar de novo quando eles acabarem.
  const paidUntil = sub?.currentPeriodEnd && sub.currentPeriodEnd > new Date() ? sub.currentPeriodEnd : undefined;
  let initPoint: string;
  try {
    const pre = await createProSubscription(workspace.id, payerEmail, paidUntil);
    // Um checkout anterior que ficou pela metade é cancelado para não ser pago por engano depois.
    if (sub?.status === "PENDING" && sub.externalId !== pre.id)
      await cancelPreapproval(sub.externalId).catch(() => {});
    await db.subscription.upsert({
      where: { workspaceId: workspace.id },
      create: { workspaceId: workspace.id, externalId: pre.id, status: "PENDING" },
      update: { externalId: pre.id, status: "PENDING" },
    });
    initPoint = pre.init_point;
  } catch (e) {
    console.error("[mercadopago] falha ao criar assinatura", e, e instanceof MercadoPagoError ? JSON.stringify(e.body) : "");
    // 400 "User bad request": o Mercado Pago não reconhece o e-mail como uma conta dele
    // (ou é o e-mail da própria conta que recebe). Ele não diz o motivo exato.
    if (e instanceof MercadoPagoError && e.status === 400)
      return fail(`O Mercado Pago não aceitou o e-mail ${payerEmail}. Use o e-mail de uma conta Mercado Pago (diferente da conta do Postador que recebe os pagamentos).`);
    return fail("Não foi possível abrir o pagamento no Mercado Pago agora. Tente de novo em alguns minutos.");
  }
  redirect(initPoint);
}

export async function cancelPro() {
  const { workspace, role } = await requireWorkspace();
  if (role !== "OWNER") fail("Só o dono da conta pode cancelar.");
  const sub = await db.subscription.findUnique({ where: { workspaceId: workspace.id } });
  if (!sub || sub.status === "CANCELLED") redirect("/app/plano");
  try {
    // Aplica na hora (sem esperar o webhook). O Pro continua até o fim do período já pago.
    await applyPreapproval(await cancelPreapproval(sub.externalId));
  } catch (e) {
    console.error("[mercadopago] falha ao cancelar assinatura", e);
    return fail("Não foi possível cancelar agora. Tente de novo em alguns minutos.");
  }
  redirect(withQuery("/app/plano", { cancelado: "1" }));
}
