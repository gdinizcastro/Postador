import Link from "next/link";
import { Flash } from "@/components/Flash";
import { requireAdmin } from "@/lib/admin-session";
import { formatDateTime } from "@/lib/format";
import { FILTERED_DAYS, LIST_MAX, listBlockedSenders, listTickets } from "@/lib/tickets";
import type { TicketSource, TicketStatus } from "@/generated/prisma/enums";
import { unblockSenderAction } from "./actions";

export const metadata = { title: "Tickets" };
export const dynamic = "force-dynamic";

const LISTS: { slug: string; status: TicketStatus; label: string; empty: string }[] = [
  { slug: "responder", status: "OPEN", label: "Para responder", empty: "Nenhum ticket esperando resposta." },
  { slug: "respondidos", status: "ANSWERED", label: "Respondidos", empty: "Nenhum ticket respondido." },
  { slug: "resolvidos", status: "CLOSED", label: "Resolvidos", empty: "Nenhum ticket resolvido." },
  { slug: "filtrados", status: "FILTERED", label: "Filtrados", empty: "Nenhuma propaganda filtrada." },
];
const SOURCE: Record<TicketSource, string> = { EMAIL: "E-mail", SITE: "Site", PANEL: "Painel" };

export default async function Page({ searchParams }: PageProps<"/admin/tickets">) {
  await requireAdmin();
  const q = await searchParams;
  const list = LISTS.find((l) => l.slug === q.lista) ?? LISTS[0];
  const filtered = list.status === "FILTERED";
  const [{ counts, tickets }, blocked] = await Promise.all([listTickets(list.status), filtered ? listBlockedSenders() : []]);
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Tickets</h1>
        <Link href="/admin/tickets/email" className="rounded-xl border border-black/15 px-4 py-2 text-sm font-semibold">Receber por e-mail</Link>
      </div>
      <Flash ok={q.ok} erro={q.erro} />
      <nav aria-label="Listas de tickets" className="mt-6 flex flex-wrap gap-2 text-sm">
        {LISTS.map((l) => (
          <Link key={l.slug} href={`/admin/tickets?lista=${l.slug}`} aria-current={l === list ? "page" : undefined}
            className={`rounded-full px-4 py-2 ${l === list ? "bg-night font-semibold text-white" : "border border-black/15 bg-white"}`}>
            {l.label} ({counts[l.status]})
          </Link>
        ))}
      </nav>
      {filtered && (
        <div className="mt-4 text-sm text-black/60">
          <p>Propaganda, boletins e remetentes bloqueados. Não geram aviso e são apagados depois de {FILTERED_DAYS} dias. Se um cliente cair aqui, abra a mensagem e clique em <strong>Não é propaganda</strong>.</p>
          {blocked.length > 0 && (
            <details className="mt-3 rounded-2xl border border-black/10 bg-white px-5 py-3">
              <summary className="cursor-pointer font-semibold text-ink">Remetentes bloqueados ({blocked.length})</summary>
              <ul className="mt-2 divide-y divide-black/5">
                {blocked.map((b) => (
                  <li key={b.address} className="flex items-center justify-between gap-3 py-2">
                    <span className="min-w-0 break-all">{b.address.startsWith("@") ? `Todos de ${b.address.slice(1)}` : b.address}</span>
                    <form action={unblockSenderAction}>
                      <input type="hidden" name="address" value={b.address} />
                      <button className="font-semibold text-brand hover:underline">Desbloquear</button>
                    </form>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}
      <ul className="mt-4 divide-y divide-black/5 overflow-hidden rounded-2xl border border-black/10 bg-white">
        {tickets.length === 0 && <li className="px-5 py-10 text-center text-sm text-black/50">{list.empty}</li>}
        {tickets.map((t) => (
          <li key={t.id}>
            <Link href={`/admin/tickets/${t.id}`} className="block px-5 py-4 hover:bg-brand-soft">
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                <strong className="text-[15px]">{t.name}</strong>
                <span className="rounded-full bg-black/5 px-2 py-0.5 text-xs">{SOURCE[t.source]}</span>
                {t.high && <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-800">Prioridade alta</span>}
                {t.account && <span className="text-xs text-black/55">{t.account}</span>}
                <span className="ml-auto text-xs text-black/50">{formatDateTime(t.lastAt)}</span>
              </span>
              <span className="mt-1 block text-sm font-medium">{t.subject}</span>
              <span className="mt-0.5 block truncate text-sm text-black/55">{t.preview}</span>
            </Link>
          </li>
        ))}
      </ul>
      {counts[list.status] > LIST_MAX && <p className="mt-3 text-xs text-black/50">Mostrando {LIST_MAX} de {counts[list.status]}.</p>}
    </div>
  );
}
