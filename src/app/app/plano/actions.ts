"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { cancelPreapproval, createProSubscription } from "@/lib/mercadopago";
import { requireWorkspace } from "@/lib/session";

export async function subscribePro() {
  const { user, workspace, role } = await requireWorkspace();
  if (role !== "OWNER") throw new Error("Só o dono do workspace pode assinar.");
  const pre = await createProSubscription(workspace.id, user.email);
  await db.subscription.upsert({
    where: { workspaceId: workspace.id },
    create: { workspaceId: workspace.id, externalId: pre.id, status: "PENDING" },
    update: { externalId: pre.id, status: "PENDING" },
  });
  redirect(pre.init_point);
}

export async function cancelPro() {
  const { workspace, role } = await requireWorkspace();
  if (role !== "OWNER") throw new Error("Só o dono do workspace pode cancelar.");
  const sub = await db.subscription.findUnique({ where: { workspaceId: workspace.id } });
  if (sub) await cancelPreapproval(sub.externalId); // o webhook rebaixa o plano para FREE
  redirect("/app/plano");
}
