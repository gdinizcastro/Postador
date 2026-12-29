import Link from "next/link";
import { CopyButton } from "@/components/affiliates/CopyButton";
import { Flash } from "@/components/Flash";
import { requireAdmin } from "@/lib/admin-session";
import { adminAffiliates } from "@/lib/affiliates";
import { formatCents, MIN_PAYOUT_CENTS } from "@/lib/affiliates-shared";
import { APP_TIMEZONE } from "@/lib/format";
import { cancelCommissionAction, markPaidAction, suspendAction } from "./actions";

export const metadata = { title: "Afiliados" };
export const dynamic = "force-dynamic";

const day = (d: Date) => d.toLocaleDateString("pt-BR", { timeZone: APP_TIMEZONE });
const small = "rounded-lg border border-black/15 px-3 py-1.5 text-xs font-semibold hover:bg-black/5";
const th = "px-4 py-3";
const table = "mt-3 overflow-x-auto rounded-2xl border border-black/10 bg-white";
const thead = "border-b border-black/10 text-xs uppercase tracking-wide text-black/50";
const tr = "border-b border-black/5 last:border-0";

export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  await requireAdmin();
  const { ok, erro } = await searchParams;
  const d = await adminAffiliates();
  const sum = (k: "waiting" | "available" | "paid") => d.affiliates.reduce((s, a) => s + a.balance[k], 0);
  const cards = [
    { label: "Pix para fazer agora", value: formatCents(d.open.reduce((s, p) => s + p.amountCents, 0)), hint: `${d.open.length} pagamento(s) em aberto` },
    { label: "Liberado", value: formatCents(sum("available")), hint: `próximo fechamento: ${day(d.nextPayday)}, a partir de ${formatCents(MIN_PAYOUT_CENTS)} por afiliado` },
    { label: "Em espera", value: formatCents(sum("waiting")), hint: "nos 7 dias depois do pagamento do cliente" },
    { label: "Já pago", value: formatCents(sum("paid")), hint: `${d.affiliates.length} afiliado(s)` },
  ];
  return (
    <div>
      <h1 className="text-2xl font-bold">Afiliados</h1>
      <Flash ok={ok} erro={erro} />
      <section className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="rounded-2xl border border-black/10 bg-white p-5">
            <p className="text-sm text-black/55">{c.label}</p>
            <p className="mt-1 text-2xl font-bold tracking-tight">{c.value}</p>
            <p className="mt-1 text-xs text-black/50">{c.hint}</p>
          </div>
        ))}
      </section>

      <h2 className="mt-8 font-semibold">Pix para fazer</h2>
      {d.open.length === 0 && <p className="mt-2 text-sm text-black/55">Nada para pagar agora. A lista é montada sozinha todo dia 10.</p>}
      <div className="mt-3 grid gap-4 lg:grid-cols-2">
        {d.open.map((p) => (
          <div key={p.id} className="rounded-2xl border border-black/10 bg-white p-5 text-sm">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0"><p className="font-semibold">{p.affiliate.fullName}</p><p className="break-all text-black/55">{p.affiliate.email}</p></div>
              <p className="text-xl font-bold">{formatCents(p.amountCents)}</p>
            </div>
            <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
              <dt className="text-black/55">CPF/CNPJ</dt><dd>{p.document}</dd>
              <dt className="text-black/55">Vencimento</dt><dd>{day(p.dueDate)} · {p._count.commissions} comissão(ões)</dd>
              <dt className="text-black/55">Chave Pix</dt><dd className="break-all">{p.pixKey}</dd>
            </dl>
            <form action={markPaidAction} className="mt-4 flex flex-wrap items-center gap-3">
              <input type="hidden" name="id" value={p.id} />
              <CopyButton text={p.pixKey} label="Copiar chave" className={small} />
              <label className="flex items-center gap-2"><input type="checkbox" name="confirmo" required className="size-4 accent-brand" />Já fiz o Pix</label>
              <button className="rounded-xl bg-night px-4 py-2 font-semibold text-white">Marcar como pago</button>
            </form>
          </div>
        ))}
      </div>

      <h2 className="mt-8 font-semibold">Comissões ainda não pagas</h2>
      <div className={table}>
        <table className="w-full text-left text-sm">
          <thead className={thead}><tr><th className={th}>Afiliado</th><th className={th}>Cliente</th><th className={th}>Plano</th><th className={th}>Valor</th><th className={th}>Situação</th><th className={th}></th></tr></thead>
          <tbody>
            {d.commissions.map((c) => {
              const client = c.referral.workspace?.memberships[0]?.user;
              return (
                <tr key={c.id} className={tr}>
                  <td className={th}>{c.affiliate.email}</td>
                  <td className={th}>{client ? <Link href={`/admin/usuarios/${client.id}`} className="text-brand hover:underline">{client.email}</Link> : "conta apagada"}</td>
                  <td className={th}>{c.cycle === "YEARLY" ? "anual" : "mensal"}</td>
                  <td className={`${th} font-semibold`}>{formatCents(c.amountCents)}</td>
                  <td className={th}>{c.payoutId ? "no pagamento em aberto" : c.status === "PENDING" ? `libera em ${day(c.availableAt)}` : "liberada"}</td>
                  <td className={th}>
                    <details>
                      <summary className="cursor-pointer text-xs text-red-700">Cancelar</summary>
                      <form action={cancelCommissionAction} className="mt-2 flex gap-2">
                        <input type="hidden" name="id" value={c.id} />
                        <input name="reason" required maxLength={200} placeholder="Motivo" aria-label="Motivo" className="w-36 rounded-lg border border-black/15 px-2 py-1 text-xs" />
                        <button className={small}>Confirmar</button>
                      </form>
                    </details>
                  </td>
                </tr>
              );
            })}
            {d.commissions.length === 0 && <tr><td colSpan={6} className="px-4 py-8 text-center text-black/50">Nenhuma comissão em aberto.</td></tr>}
          </tbody>
        </table>
      </div>

      <h2 className="mt-8 font-semibold">Quem participa</h2>
      <div className={table}>
        <table className="w-full text-left text-sm">
          <thead className={thead}><tr><th className={th}>Afiliado</th><th className={th}>Link</th><th className={th}>Cliques</th><th className={th}>Contas</th><th className={th}>Liberado</th><th className={th}>Já pago</th><th className={th}></th></tr></thead>
          <tbody>
            {d.affiliates.map((a) => (
              <tr key={a.id} className={tr}>
                <td className={th}>{a.userId ? <Link href={`/admin/usuarios/${a.userId}`} className="font-medium text-brand hover:underline">{a.fullName}</Link> : `${a.fullName} (conta apagada)`}<span className="block text-xs text-black/50">{a.email}</span></td>
                <td className={th}>/r/{a.code}</td>
                <td className={th}>{a.clicks}</td>
                <td className={th}>{a._count.referrals}</td>
                <td className={th}>{formatCents(a.balance.available)}</td>
                <td className={th}>{formatCents(a.balance.paid)}</td>
                <td className={th}>
                  <form action={suspendAction}>
                    <input type="hidden" name="id" value={a.id} /><input type="hidden" name="suspended" value={a.suspendedAt ? "0" : "1"} />
                    <button className={small}>{a.suspendedAt ? "Reativar" : "Suspender"}</button>
                  </form>
                </td>
              </tr>
            ))}
            {d.affiliates.length === 0 && <tr><td colSpan={7} className="px-4 py-8 text-center text-black/50">Nenhum afiliado ainda.</td></tr>}
          </tbody>
        </table>
      </div>

      {d.paid.length > 0 && (
        <>
          <h2 className="mt-8 font-semibold">Últimos pagamentos feitos</h2>
          <ul className="mt-3 divide-y divide-black/5 rounded-2xl border border-black/10 bg-white px-5 text-sm">
            {d.paid.map((p) => <li key={p.id} className="flex flex-wrap justify-between gap-3 py-3"><span>{p.affiliate.fullName} · {p.affiliate.email}</span><span>{day(p.paidAt!)} · <strong>{formatCents(p.amountCents)}</strong></span></li>)}
          </ul>
        </>
      )}
    </div>
  );
}
