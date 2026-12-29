import Link from "next/link";
import { JsonLd } from "@/components/site/JsonLd";
import { AFFILIATE_COOKIE_DAYS, COMMISSION_HOLD_DAYS, commissionFor, formatCents, MIN_PAYOUT_CENTS, PAYOUT_DAY } from "@/lib/affiliates-shared";
import { priceOf, TIER_ORDER, TIERS } from "@/lib/plans";
import { pageMetadata } from "@/lib/seo";
import { breadcrumbLd } from "@/lib/structured-data";

export const metadata = pageMetadata({
  title: "Programa de afiliados",
  description: `Indique o Postador.site e receba por Pix: a 2ª mensalidade de cada cliente no plano mensal, ou 2 mensalidades no plano anual. Pagamento todo dia ${PAYOUT_DAY}.`,
  path: "/afiliados",
});

const cents = (v: number) => Math.round(v * 100);
const STEPS = [
  { t: "Pegue seu link", d: "Crie uma conta, informe sua chave Pix e copie o link. Não precisa ser assinante." },
  { t: "Indique", d: `Quem clicar e criar a conta em até ${AFFILIATE_COOKIE_DAYS} dias fica registrado como seu cliente.` },
  { t: "Receba", d: `A comissão é liberada ${COMMISSION_HOLD_DAYS} dias depois do pagamento do cliente. O Pix sai todo dia ${PAYOUT_DAY}, a partir de ${formatCents(MIN_PAYOUT_CENTS)}.` },
];

export default function AfiliadosPage() {
  const join = <Link href="/cadastrar?afiliado=1" className="cta inline-block rounded-2xl bg-brand px-9 py-4 text-lg font-extrabold text-white hover:bg-brand-dark">Quero ser afiliado</Link>;
  return (
    <>
      <JsonLd data={breadcrumbLd([{ name: "Programa de afiliados", path: "/afiliados" }])} />
      <section className="bg-dots relative overflow-hidden text-white">
        <div aria-hidden className="pointer-events-none absolute -right-40 -top-56 size-[640px] rounded-full bg-[radial-gradient(circle,rgba(10,108,240,.45),rgba(10,108,240,0)_65%)]" />
        <div className="relative mx-auto max-w-4xl px-6 pb-20 pt-14 text-center md:pt-20">
          <h1 className="text-4xl font-black leading-[1.05] tracking-tight md:text-6xl">Indique o Postador.site e <span className="text-brand-light">receba por Pix.</span></h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-white/75">Você ganha a 2ª mensalidade de cada cliente no plano mensal, ou 2 mensalidades se ele assinar o anual.</p>
          <div className="mt-9">{join}</div>
          <p className="mt-4 text-sm text-white/70">Já tem conta? <Link href="/entrar?proximo=/app/afiliados" className="font-semibold text-white underline">Entre e pegue seu link</Link></p>
        </div>
      </section>

      <section className="bg-white">
        <div className="mx-auto max-w-4xl px-6 py-20">
          <h2 className="text-center text-3xl font-black tracking-tight md:text-4xl">Quanto você ganha por cliente</h2>
          <div className="mt-9 overflow-x-auto rounded-3xl border border-black/10">
            <table className="w-full text-left">
              <thead className="bg-paper text-sm text-black/60"><tr><th className="px-5 py-4">Plano do cliente</th><th className="px-5 py-4">Se pagar por mês</th><th className="px-5 py-4">Se pagar o ano</th></tr></thead>
              <tbody>
                {TIER_ORDER.map((t) => (
                  <tr key={t} className="border-t border-black/10">
                    <th className="px-5 py-4 font-bold">{TIERS[t].label}</th>
                    <td className="px-5 py-4 text-lg font-extrabold text-brand">{formatCents(commissionFor("MONTHLY", cents(priceOf(t, "MONTHLY")), 2))}</td>
                    <td className="px-5 py-4 text-lg font-extrabold text-brand">{formatCents(commissionFor("YEARLY", cents(priceOf(t, "YEARLY")), 0))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-center text-sm text-black/60">Uma comissão por cliente. No mensal, ela vem quando ele paga a 2ª mensalidade. Se ele usar um desconto, vale o valor pago.</p>
        </div>
      </section>

      <section className="bg-paper">
        <div className="mx-auto max-w-5xl px-6 py-20">
          <h2 className="text-center text-3xl font-black tracking-tight md:text-4xl">Como funciona</h2>
          <ol className="mt-9 grid gap-5 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.t} className="rounded-3xl bg-white p-7">
                <span className="flex size-10 items-center justify-center rounded-full bg-brand font-extrabold text-white">{i + 1}</span>
                <h3 className="mt-4 text-xl font-extrabold">{s.t}</h3>
                <p className="mt-2 leading-relaxed text-black/65">{s.d}</p>
              </li>
            ))}
          </ol>
          <div className="mt-11 text-center">
            {join}
            <p className="mt-5 text-sm"><Link href="/afiliados/regulamento" className="text-brand underline">Ler o regulamento</Link></p>
          </div>
        </div>
      </section>
    </>
  );
}
