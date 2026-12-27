"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { withQuery } from "@/lib/action-result";
import { REFRESH_MINUTES, refreshCompanyInsights } from "@/lib/insights/collect";
import { requireActiveCompany } from "@/lib/session";

const PAGE = "/app/insights";

// Busca os números agora (em vez de esperar a coleta automática a cada 6 horas).
export async function refreshInsightsAction(formData: FormData) {
  const { company } = await requireActiveCompany();
  const r = await refreshCompanyInsights(company.id);
  const keep = { periodo: String(formData.get("periodo") ?? "") || null, rede: String(formData.get("rede") ?? "") || null };
  revalidatePath(PAGE);
  redirect(withQuery(PAGE, r.skipped
    ? { ...keep, erro: `Os números foram atualizados há pouco. Dá para atualizar de novo a cada ${REFRESH_MINUTES} minutos.` }
    : { ...keep, ok: "Números atualizados." }));
}
