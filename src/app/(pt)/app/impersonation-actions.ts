"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { logAdmin } from "@/lib/admin";
import { auth } from "@/lib/auth";

// Volta para a conta do administrador depois de acessar a conta de um cliente.
export async function stopImpersonatingAction() {
  const h = await headers();
  const session = await auth.api.getSession({ headers: h });
  const adminId = session?.session.impersonatedBy;
  if (!session || !adminId) redirect("/app");
  await auth.api.stopImpersonating({ headers: h });
  await logAdmin(adminId, "saiu da conta", session.user.id, session.user.email);
  redirect(`/admin/usuarios/${session.user.id}`);
}
