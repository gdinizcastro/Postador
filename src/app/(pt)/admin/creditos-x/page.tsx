import Link from "next/link";
import { Flash } from "@/components/Flash";
import { requireAdmin } from "@/lib/admin-session";
import { X_ENABLED } from "@/lib/features";
import { formatBRL } from "@/lib/plans";
import { xCreditStats } from "@/lib/x-credits";
import { X_PACK } from "@/lib/x-credits-pack";
import { formatCredits } from "@/lib/x-credits-shared";
import { grantXCreditsByEmailAction } from "../actions";

export const metadata = { title: "Créditos do X" };
export const dynamic = "force-dynamic";

const input = "rounded-xl border border-black/15 px-3 py-2 text-sm outline-none focus:border-brand";
const n = (v: number) => v.toLocaleString("pt-BR");

export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  await requireAdmin();
  const { ok, erro } = await searchParams;
  const s = await xCreditStats();
  const cards = [
    { label: "Vendas em 30 dias", value: formatBRL(s.sales30.amountBRL), hint: `${s.sales30.count} pagamento(s) · ${formatCredits(s.sales30.credits)}` },
    { label: "Usados em 30 dias", value: n(s.used30), hint: `${n(s.posts30)} post(s) comuns · ${n(s.links30)} com link` },
    { label: "Custo estimado do X em 30 dias", value: s.costUSD30.toLocaleString("pt-BR", { style: "currency", currency: "USD" }), hint: "pelo preço de tabela, sem impostos; confira na sua conta do X" },
    { label: "Saldo parado nas contas", value: n(s.balance), hint: `${s.recharges} recarga(s) mensal(is) ativa(s)` },
  ];
  return (
    <div>
      <h1 className="text-2xl font-bold">Créditos do X</h1>
      <Flash ok={ok} erro={erro} />
      {!X_ENABLED && <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">O X está desligado no site (X_ENABLED). Os clientes ainda não veem esta função.</p>}

      <section className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="rounded-2xl border border-black/10 bg-white p-5">
            <p className="text-sm text-black/55">{c.label}</p>
            <p className="mt-1 text-3xl font-bold tracking-tight">{c.value}</p>
            <p className="mt-1 text-xs text-black/50">{c.hint}</p>
          </div>
        ))}
      </section>

      <form action={grantXCreditsByEmailAction} className="mt-6 flex flex-wrap items-end gap-2 rounded-2xl border border-black/10 bg-white p-5">
        <h2 className="w-full font-semibold">Dar créditos a uma conta</h2>
        <label className="text-xs text-black/55">E-mail do dono da conta<input name="email" type="email" required className={`${input} mt-1 block w-64`} /></label>
        <label className="text-xs text-black/55">Créditos<input name="credits" type="number" min={1} step={1} defaultValue={X_PACK.credits} required className={`${input} mt-1 block w-32`} /></label>
        <label className="text-xs text-black/55">Motivo (só você vê)<input name="note" maxLength={200} className={`${input} mt-1 block w-56`} /></label>
        <button className="rounded-xl bg-night px-4 py-2 text-sm font-semibold text-white">Adicionar</button>
      </form>

      <h2 className="mt-8 font-semibold">Contas com créditos</h2>
      <div className="mt-3 overflow-x-auto rounded-2xl border border-black/10 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-black/10 text-xs uppercase tracking-wide text-black/50">
            <tr><th className="px-4 py-3">Conta</th><th className="px-4 py-3">Saldo</th><th className="px-4 py-3">Usados (30 dias)</th><th className="px-4 py-3">Posts (30 dias)</th><th className="px-4 py-3">Recarga mensal</th></tr>
          </thead>
          <tbody>
            {s.accounts.map((a) => (
              <tr key={a.id} className="border-b border-black/5 last:border-0 hover:bg-black/[.02]">
                <td className="px-4 py-3">
                  {a.owner ? <Link href={`/admin/usuarios/${a.owner.id}#creditos-x`} className="font-medium text-brand hover:underline">{a.owner.email}</Link> : a.name}
                </td>
                <td className="px-4 py-3 font-semibold">{n(a.balance)}</td>
                <td className="px-4 py-3">{n(a.used)}</td>
                <td className="px-4 py-3">{a.posts} comuns · {a.links} com link</td>
                <td className="px-4 py-3">{a.recharge ? formatCredits(a.recharge) : "—"}</td>
              </tr>
            ))}
            {s.accounts.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-black/50">Nenhuma conta com créditos ainda.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-black/50">Clique na conta para adicionar, remover, ver o extrato ou cancelar a recarga. A lista mostra até 200 contas.</p>
    </div>
  );
}
