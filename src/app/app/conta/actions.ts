"use server";

import { redirect } from "next/navigation";
import { withQuery } from "@/lib/action-result";
import { disconnectCanva } from "@/lib/canva";
import { requireWorkspace } from "@/lib/session";

// Desconecta a conta do Canva da pessoa (revoga o acesso no Canva e apaga os tokens).
export async function disconnectCanvaAction() {
  const { user } = await requireWorkspace();
  await disconnectCanva(user.id);
  redirect(withQuery("/app/conta", { ok: "Canva desconectado." }) + "#canva");
}
