"use server";

import { redirect } from "next/navigation";
import { withQuery } from "@/lib/action-result";
import { logAdmin } from "@/lib/admin";
import { requireAdmin } from "@/lib/admin-session";
import { AffiliateError, cancelCommission, markPayoutPaid, setAffiliateSuspended } from "@/lib/affiliates";
import { formatCents } from "@/lib/affiliates-shared";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

async function run(ok: string, fn: () => Promise<unknown>) {
  let erro: string | null = null;
  try {
    await fn();
  } catch (e) {
    if (!(e instanceof AffiliateError)) console.error("[afiliados] falha no painel", e);
    erro = e instanceof AffiliateError ? e.message : "Não foi possível concluir. Veja os registros do servidor.";
  }
  redirect(withQuery("/admin/afiliados", erro ? { erro } : { ok }));
}

export async function markPaidAction(form: FormData) {
  const s = await requireAdmin();
  await run("Pagamento marcado como feito. O afiliado foi avisado por e-mail.", async () => {
    if (form.get("confirmo") !== "on") throw new AffiliateError("Marque que o Pix já foi feito.");
    const p = await markPayoutPaid(str(form, "id"));
    await logAdmin(s.user.id, "pagar afiliado", p.affiliateId, `${formatCents(p.amountCents)} para ${p.affiliate.email}`);
  });
}

export async function cancelCommissionAction(form: FormData) {
  const s = await requireAdmin();
  await run("Comissão cancelada.", async () => {
    const reason = str(form, "reason");
    if (!reason) throw new AffiliateError("Informe o motivo do cancelamento.");
    await cancelCommission(str(form, "id"), reason);
    await logAdmin(s.user.id, "cancelar comissão de afiliado", str(form, "id"), reason);
  });
}

export async function suspendAction(form: FormData) {
  const s = await requireAdmin();
  const suspended = str(form, "suspended") === "1";
  await run(suspended ? "Afiliado suspenso." : "Afiliado reativado.", async () => {
    const a = await setAffiliateSuspended(str(form, "id"), suspended);
    await logAdmin(s.user.id, suspended ? "suspender afiliado" : "reativar afiliado", a.id, a.email);
  });
}
