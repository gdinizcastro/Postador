import { requireAdmin } from "@/lib/admin-session";
import { waitlistCsv } from "@/lib/waitlist";

export const dynamic = "force-dynamic";

// Baixa a lista de espera do site em inglês em CSV (abre no Excel ou no Google Planilhas).
export async function GET() {
  await requireAdmin();
  const csv = await waitlistCsv();
  const day = new Date().toISOString().slice(0, 10);
  return new Response("\uFEFF" + csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="lista-de-espera-en-${day}.csv"`,
      "cache-control": "no-store",
    },
  });
}
