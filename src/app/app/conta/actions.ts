"use server";

import { redirect } from "next/navigation";
import { withQuery } from "@/lib/action-result";
import { disconnectCanva } from "@/lib/canva";
import { env } from "@/lib/env";
import { brevoEnabled, sendEmail } from "@/lib/email/brevo";
import { problemReportEmail } from "@/lib/email/templates";
import { requireWorkspace } from "@/lib/session";

// "Reportar um problema": manda a mensagem do cliente para o contato@ do Postador.
// A resposta vai direto para o e-mail do cliente (reply-to).
export async function reportProblem(form: FormData) {
  const { user, workspace } = await requireWorkspace();
  const message = String(form.get("mensagem") ?? "").trim().slice(0, 4000);
  if (message.length < 5) redirect(withQuery("/app/conta", { erro: "Conte o que aconteceu para podermos ajudar." }) + "#problema");
  if (!brevoEnabled()) redirect(withQuery("/app/conta", { erro: `Não foi possível enviar agora. Escreva para ${env.EMAIL_FROM}.` }) + "#problema");
  try {
    await sendEmail({
      to: { email: env.EMAIL_FROM, name: "Postador" },
      ...problemReportEmail({ name: user.name, email: user.email, plan: workspace.plan, workspaceId: workspace.id, message }),
    });
  } catch (e) {
    console.error("[conta] falha ao enviar problema relatado", e);
    redirect(withQuery("/app/conta", { erro: `Não foi possível enviar agora. Escreva para ${env.EMAIL_FROM}.` }) + "#problema");
  }
  redirect(withQuery("/app/conta", { ok: "Recebemos sua mensagem. Vamos responder no seu e-mail." }));
}

// Desconecta a conta do Canva da pessoa (revoga o acesso no Canva e apaga os tokens).
export async function disconnectCanvaAction() {
  const { user } = await requireWorkspace();
  await disconnectCanva(user.id);
  redirect(withQuery("/app/conta", { ok: "Canva desconectado." }) + "#canva");
}
