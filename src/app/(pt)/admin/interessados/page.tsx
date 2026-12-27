import Link from "next/link";
import { requireAdmin } from "@/lib/admin-session";
import { formatDateTime, PLATFORM_LABEL } from "@/lib/format";
import { BUSINESS_TYPES, listWaitlist, waitlistSummary } from "@/lib/waitlist";
import type { Platform } from "@/generated/prisma/enums";

export const metadata = { title: "Lista de espera (EN)" };
export const dynamic = "force-dynamic";

const TYPE_PT: Record<string, string> = {
  solo: "Freelancer / social media", small_business: "Pequena empresa", agency: "Agência", creator: "Criador de conteúdo", other: "Outro",
};
const typeLabel = (t: string | null) => (t ? TYPE_PT[t] ?? BUSINESS_TYPES[t as keyof typeof BUSINESS_TYPES] ?? t : "—");
const netLabel = (n: string) => PLATFORM_LABEL[n as Platform] ?? n;

function Top({ title, items }: { title: string; items: [string, number][] }) {
  return (
    <div className="rounded-2xl border border-black/10 bg-white p-5">
      <h2 className="text-sm text-black/55">{title}</h2>
      {items.length === 0 ? <p className="mt-2 text-sm text-black/45">Ainda sem dados.</p> : (
        <ul className="mt-2 space-y-1 text-sm">
          {items.slice(0, 6).map(([k, v]) => <li key={k} className="flex justify-between gap-3"><span className="truncate">{k}</span><span className="font-semibold">{v}</span></li>)}
        </ul>
      )}
    </div>
  );
}

// Quem se inscreveu na página em inglês (/en) para medir o interesse antes de lançar em dólar.
export default async function Page({ searchParams }: { searchParams: Promise<{ pagina?: string }> }) {
  await requireAdmin();
  const { pagina } = await searchParams;
  const page = Math.max(1, Number(pagina) || 1);
  const [{ total, pages, entries }, s] = await Promise.all([listWaitlist({ page }), waitlistSummary()]);
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Lista de espera (EN) <span className="text-base font-normal text-black/50">({total})</span></h1>
        <div className="flex gap-2 text-sm">
          <Link href="/en" target="_blank" className="rounded-xl border border-black/15 px-4 py-2 font-semibold">Ver a página</Link>
          {total > 0 && <a href="/admin/interessados/csv" className="rounded-xl bg-night px-4 py-2 font-semibold text-white">Baixar CSV</a>}
        </div>
      </div>
      <p className="mt-2 text-sm text-black/55">Pessoas de fora do Brasil que pediram acesso à versão em inglês, em postador.site/en. {s.last7} nos últimos 7 dias.</p>

      <section className="mt-6 grid gap-4 md:grid-cols-3">
        <Top title="Países" items={s.countries} />
        <Top title="Tipo de cliente" items={s.businessTypes.map(([k, v]) => [typeLabel(k), v])} />
        <Top title="Redes que usam" items={s.networks.map(([k, v]) => [netLabel(k), v])} />
      </section>

      <div className="mt-6 overflow-x-auto rounded-2xl border border-black/10 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-black/10 text-xs uppercase tracking-wide text-black/50">
            <tr><th className="px-4 py-3">Pessoa</th><th className="px-4 py-3">País</th><th className="px-4 py-3">Tipo</th><th className="px-4 py-3">Marcas</th><th className="px-4 py-3">Redes</th><th className="px-4 py-3">Mensagem</th><th className="px-4 py-3">Quando</th></tr>
          </thead>
          <tbody>
            {entries.length === 0 && <tr><td colSpan={7} className="px-4 py-8 text-center text-black/50">Ninguém se inscreveu ainda.</td></tr>}
            {entries.map((e) => (
              <tr key={e.id} className="border-b border-black/5 align-top last:border-0">
                <td className="px-4 py-3"><div className="font-medium">{e.name || "—"}</div><a href={`mailto:${e.email}`} className="text-brand">{e.email}</a>{e.source && <div className="text-xs text-black/45">origem: {e.source}</div>}</td>
                <td className="px-4 py-3">{e.country || "—"}</td>
                <td className="px-4 py-3">{typeLabel(e.businessType)}</td>
                <td className="px-4 py-3">{e.brands || "—"}</td>
                <td className="px-4 py-3">{e.networks.map(netLabel).join(", ") || "—"}</td>
                <td className="max-w-xs px-4 py-3 whitespace-pre-line text-black/70">{e.message || "—"}</td>
                <td className="px-4 py-3 whitespace-nowrap text-black/55">{formatDateTime(e.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {pages > 1 && (
        <nav className="mt-4 flex gap-2 text-sm">
          {page > 1 && <Link href={`/admin/interessados?pagina=${page - 1}`} className="rounded-xl border border-black/15 px-3 py-1.5">← Anteriores</Link>}
          {page < pages && <Link href={`/admin/interessados?pagina=${page + 1}`} className="rounded-xl border border-black/15 px-3 py-1.5">Próximos →</Link>}
        </nav>
      )}
    </div>
  );
}
