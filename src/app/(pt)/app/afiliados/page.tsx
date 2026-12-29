import Link from "next/link";
import { AffiliateForm } from "@/components/affiliates/AffiliateForm";
import { CopyButton } from "@/components/affiliates/CopyButton";
import { PitchPicker } from "@/components/affiliates/PitchPicker";
import { affiliatePitches } from "@/components/affiliates/pitch-views";
import { Flash } from "@/components/Flash";
import { affiliateDashboard } from "@/lib/affiliates";
import { COMMISSION_HOLD_DAYS, formatCents, maskName, MIN_PAYOUT_CENTS, PAYOUT_DAY } from "@/lib/affiliates-shared";
import { BASE_URL } from "@/lib/env";
import { APP_TIMEZONE } from "@/lib/format";
import { requireUser } from "@/lib/session";
import { changeCodeAction, joinAction, updateAction } from "./actions";

export const metadata = { title: "Afiliados" };

const box = "rounded-3xl border border-black/10 bg-white p-6 md:p-8";
const day = (d: Date) => d.toLocaleDateString("pt-BR", { timeZone: APP_TIMEZONE });
type Dash = NonNullable<Awaited<ReturnType<typeof affiliateDashboard>>>;

const RULES = [
  <>Plano mensal: você ganha o valor da <strong>2ª mensalidade</strong> que o cliente pagar.</>,
  <>Plano anual: você ganha o valor de <strong>2 mensalidades</strong>.</>,
  <>A comissão é liberada <strong>{COMMISSION_HOLD_DAYS} dias</strong> depois do pagamento do cliente.</>,
  <>Pagamos por Pix todo <strong>dia {PAYOUT_DAY}</strong>, a partir de <strong>{formatCents(MIN_PAYOUT_CENTS)}</strong> liberados.</>,
];
const Rules = () => <ul className="list-disc space-y-1.5 pl-5 text-sm text-black/70">{RULES.map((r, i) => <li key={i}>{r}</li>)}</ul>;

function statusOf(r: Dash["referrals"][number]) {
  const c = r.commission;
  if (!c) return r._count.payments > 0 ? "Pagou a 1ª mensalidade" : "Criou a conta";
  if (c.status === "CANCELLED") return "Comissão cancelada";
  if (c.payout?.status === "PAID") return "Comissão paga";
  return c.status === "PENDING" ? `Liberada em ${day(c.availableAt)}` : "Comissão liberada";
}

export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const user = await requireUser();
  const [{ ok, erro }, a] = await Promise.all([searchParams, affiliateDashboard(user.id)]);

  if (!a)
    return (
      <div className="max-w-3xl">
        <h1 className="text-2xl font-semibold">Programa de afiliados</h1>
        <p className="mt-2 text-black/60">Indique o Postador.site com o seu link e receba por cada cliente que assinar.</p>
        <Flash ok={ok} erro={erro} />
        <section className={`${box} mt-6`}><h2 className="mb-3 text-lg font-bold">Como funciona</h2><Rules /></section>
        <section className={`${box} mt-5`}>
          <h2 className="mb-4 text-lg font-bold">Quem vai receber</h2>
          <AffiliateForm action={joinAction} join defaults={{ fullName: user.name }} />
        </section>
      </div>
    );

  const link = `${BASE_URL}/r/${a.code}`;
  const cards = [
    { label: "Em espera", value: a.balance.waiting, hint: `nos ${COMMISSION_HOLD_DAYS} dias depois do pagamento` },
    { label: "Liberado", value: a.balance.available, hint: a.balance.available >= MIN_PAYOUT_CENTS ? `próximo pagamento: ${day(a.nextPayday)}` : `faltam ${formatCents(MIN_PAYOUT_CENTS - a.balance.available)} para o mínimo` },
    { label: "Já recebido", value: a.balance.paid, hint: a.balance.paying > 0 ? `mais ${formatCents(a.balance.paying)} em pagamento` : "total pago por Pix" },
  ];
  return (
    <div>
      <h1 className="text-2xl font-semibold">Programa de afiliados</h1>
      <Flash ok={ok} erro={erro} />
      {a.suspendedAt && <p className="mt-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">Sua participação está suspensa: o link não registra novos clientes e os pagamentos estão parados. Fale com a gente em <Link href="/app/suporte" className="underline">Suporte</Link>.</p>}

      <section className={`${box} mt-6`}>
        <h2 className="text-lg font-bold">Seu link</h2>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <code className="min-w-0 flex-1 break-all rounded-xl bg-black/5 px-4 py-2.5 text-sm">{link}</code>
          <CopyButton text={link} label="Copiar link" />
        </div>
        <p className="mt-3 text-sm text-black/60">{a.clicks.toLocaleString("pt-BR")} clique(s) · {a._count.referrals.toLocaleString("pt-BR")} conta(s) criada(s)</p>
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer text-brand">Personalizar o link</summary>
          <form action={changeCodeAction} className="mt-3 flex flex-wrap items-end gap-2">
            <label className="text-xs text-black/55">Final do link<input name="code" defaultValue={a.code} required minLength={3} maxLength={30} autoCapitalize="none" spellCheck={false} className="mt-1 block rounded-xl border border-black/15 px-3 py-2 text-sm" /></label>
            <button className="rounded-xl border border-black/15 px-4 py-2 font-semibold hover:bg-black/5">Salvar</button>
            <p className="w-full text-xs text-black/55">O link atual deixa de funcionar quando você salva outro.</p>
          </form>
        </details>
      </section>

      <section className="mt-5 grid gap-4 sm:grid-cols-3">
        {cards.map((c) => (
          <div key={c.label} className="rounded-3xl border border-black/10 bg-white p-6">
            <p className="text-sm text-black/55">{c.label}</p>
            <p className="mt-1 text-3xl font-bold tracking-tight">{formatCents(c.value)}</p>
            <p className="mt-1 text-xs text-black/55">{c.hint}</p>
          </div>
        ))}
      </section>

      <section className={`${box} mt-5`}>
        <h2 className="text-lg font-bold">Clientes indicados</h2>
        {a.referrals.length === 0 ? <p className="mt-3 text-sm text-black/60">Ninguém criou conta pelo seu link ainda.</p> : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-black/10 text-xs text-black/50"><tr><th className="py-2 pr-4">Cliente</th><th className="py-2 pr-4">Cadastro</th><th className="py-2 pr-4">Situação</th><th className="py-2 text-right">Comissão</th></tr></thead>
              <tbody>
                {a.referrals.map((r) => (
                  <tr key={r.id} className="border-b border-black/5 last:border-0">
                    <td className="py-2.5 pr-4">{maskName(r.workspace?.memberships[0]?.user.name)}</td>
                    <td className="py-2.5 pr-4">{day(r.createdAt)}</td>
                    <td className="py-2.5 pr-4">{statusOf(r)}</td>
                    <td className="py-2.5 text-right font-medium">{r.commission && r.commission.status !== "CANCELLED" ? formatCents(r.commission.amountCents) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {!a.suspendedAt && (
        <section className={`${box} mt-5`}>
          <h2 className="text-lg font-bold">Mensagens prontas</h2>
          <p className="mb-5 mt-1 text-sm text-black/60">Escolha quem você quer indicar e copie o texto. Seu link já está nele.</p>
          <PitchPicker pitches={affiliatePitches()} link={link} />
        </section>
      )}

      {a.payouts.length > 0 && (
        <section className={`${box} mt-5`}>
          <h2 className="text-lg font-bold">Pagamentos</h2>
          <ul className="mt-3 divide-y divide-black/5 text-sm">
            {a.payouts.map((p) => (
              <li key={p.id} className="flex justify-between gap-4 py-2.5">
                <span>{day(p.dueDate)} · {p.status === "PAID" ? `pago em ${day(p.paidAt!)}` : "em pagamento"}</span><strong>{formatCents(p.amountCents)}</strong>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <section className={box}>
          <h2 className="mb-4 text-lg font-bold">Dados para receber</h2>
          <AffiliateForm action={updateAction} defaults={{ fullName: a.fullName, document: a.document, pixKey: a.pixKey }} />
        </section>
        <section className={box}>
          <h2 className="mb-3 text-lg font-bold">Regras</h2>
          <Rules />
          <p className="mt-4 text-sm"><Link href="/afiliados/regulamento" target="_blank" className="text-brand underline">Ler o regulamento</Link></p>
        </section>
      </div>
    </div>
  );
}
