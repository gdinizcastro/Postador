import Link from "next/link";
import { redirect } from "next/navigation";
import { CardForm } from "@/components/billing/CardForm";
import { Reveal } from "@/components/billing/Reveal";
import { Flash } from "@/components/Flash";
import { planFeatures } from "@/components/PlanCard";
import { IconCheck, IconLock } from "@/components/site/icons";
import { deferredStartDate, paidUntilOf } from "@/lib/billing";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { PLANS, formatBRL } from "@/lib/plans";
import { activePromo, promoPrice } from "@/lib/promo";
import { requireWorkspace } from "@/lib/session";
import { payWithPix, subscribeProWithCard, subscribeProWithMpAccount } from "../plano/actions";

export const metadata = { title: "Checkout" };

const fmt = (d: Date) => d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
const addMonth = (d: Date) => {
  const n = new Date(d);
  n.setMonth(n.getMonth() + 1);
  return n;
};

function Line({ label, children, strong }: { label: string; children: React.ReactNode; strong?: boolean }) {
  return (
    <div className={`flex justify-between gap-4 py-2.5 text-sm ${strong ? "text-base font-bold" : ""}`}>
      <span className={strong ? "" : "text-black/60"}>{label}</span>
      <span className="text-right font-medium">{children}</span>
    </div>
  );
}

// Página de checkout do Pro: resumo da compra à esquerda, cartão (formulário do Mercado Pago) à direita.
export default async function CheckoutPage({ searchParams }: PageProps<"/app/checkout">) {
  const q = await searchParams;
  const { user, workspace, role } = await requireWorkspace();
  if (role !== "OWNER") redirect("/app/plano?erro=S%C3%B3+o+dono+da+conta+pode+assinar.");
  const sub = await db.subscription.findUnique({ where: { workspaceId: workspace.id } });
  if (sub?.status === "AUTHORIZED") redirect("/app/conta");

  const pro = PLANS.PRO;
  const now = new Date();
  const pix = q.metodo === "pix";
  // Cartão: quem ainda tem dias pagos (cartão cancelado, Pix ou teste grátis) só é cobrado quando eles acabarem.
  const firstCharge = deferredStartDate(workspace.plan, paidUntilOf(sub?.currentPeriodEnd, workspace.pixPaidUntil), now, workspace.trialEndsAt) ?? now;
  const chargesToday = firstCharge === now;
  // Pix: paga hoje; o mês começa no fim do que já estiver pago (ou do teste grátis).
  const pixStart = [workspace.pixPaidUntil, workspace.plan === "PRO" ? sub?.currentPeriodEnd : null, workspace.plan === "TRIAL" ? workspace.trialEndsAt : null]
    .reduce<Date>((a, d) => (d && d > a ? d : a), now);
  const periodStart = pix ? pixStart : firstCharge;
  const statement = env.MERCADOPAGO_STATEMENT_NAME;
  // Oferta com desconto (página de anúncios): vale no cartão (meses seguidos) e no Pix (mês a mês).
  const promo = activePromo(workspace);
  const price = promo ? promoPrice(promo) : pro.priceBRL;
  const promoMonths = promo ? (promo.monthsLeft === 1 ? "no 1º mês" : `nos ${promo.monthsLeft} primeiros meses`) : "";

  return (
    <div className="max-w-5xl">
      <Link href="/app/plano" className="text-sm text-black/55 hover:text-black">← Voltar aos planos</Link>
      <h1 className="mt-3 text-2xl font-semibold">Finalizar assinatura</h1>
      <Flash erro={q.erro} />
      {promo && (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl bg-[#FF4D1A] px-5 py-4 text-white">
          <span className="rounded-lg bg-white px-2.5 py-1 text-sm font-black text-[#FF4D1A]">-{promo.percentOff}%</span>
          <p className="font-bold">
            Oferta ativada: {formatBRL(price)}/mês {promoMonths}
            {pix ? " pagos com Pix" : ""}. Depois, {formatBRL(pro.priceBRL)}/mês.
          </p>
        </div>
      )}

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        {/* Resumo da compra */}
        <section className="rounded-3xl border border-black/10 bg-white p-6 md:p-8">
          <h2 className="text-lg font-bold">Resumo da compra</h2>
          <div className="mt-4 rounded-2xl bg-paper p-4">
            <p className="font-bold">Postador.site {pro.label}</p>
            <ul className="mt-3 space-y-2 text-sm text-black/75">
              {planFeatures(pro).map((f) => (
                <li key={f} className="flex gap-2"><IconCheck className="mt-0.5 size-4 flex-none text-brand" />{f}</li>
              ))}
            </ul>
          </div>

          <div className="mt-4 divide-y divide-black/5">
            <Line label="Plano">{pro.label} mensal</Line>
            {promo ? (
              <>
                <Line label="Valor"><s className="mr-1.5 text-black/40">{formatBRL(pro.priceBRL)}</s>{formatBRL(price)}/mês</Line>
                <Line label="Oferta">{promo.percentOff}% off {promoMonths}{pix ? " (1 mês por Pix)" : `, depois ${formatBRL(pro.priceBRL)}/mês`}</Line>
              </>
            ) : (
              <Line label="Valor">{formatBRL(pro.priceBRL)}/mês</Line>
            )}
            <Line label="Forma de pagamento">{pix ? "Pix" : "Cartão de crédito"}</Line>
            <Line label="Prazo contratado">
              {pix ? "1 mês, sem renovação automática" : "1 mês, renovado automaticamente"}
            </Line>
            <Line label="Período">
              {fmt(periodStart)} a {fmt(addMonth(periodStart))}
            </Line>
            {pix ? (
              <Line label="Renovação">aviso por e-mail 3 dias antes de vencer</Line>
            ) : (
              <>
                <Line label="Próximas cobranças">todo dia {firstCharge.toLocaleDateString("pt-BR", { day: "numeric", timeZone: "America/Sao_Paulo" })}, até você cancelar</Line>
                <Line label="Nome na fatura do cartão">{statement}</Line>
              </>
            )}
            <Line label="Cliente">{user.email}</Line>
            <Line label={pix || chargesToday ? "Total hoje" : `Total em ${fmt(firstCharge)}`} strong>{formatBRL(price)}</Line>
          </div>

          {pix && periodStart > now && (
            <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm">
              Você já tem acesso até {fmt(periodStart)}. O mês pago agora começa nessa data: você não perde nenhum dia.
            </p>
          )}
          {!pix && !chargesToday && (
            <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm">
              {workspace.plan === "TRIAL" && firstCharge === workspace.trialEndsAt
                ? `Seu teste grátis vai até ${fmt(firstCharge)}. Nada é cobrado hoje: a primeira cobrança acontece nessa data.`
                : `Você ainda tem Pro pago até ${fmt(firstCharge)}. Nada é cobrado hoje: a primeira cobrança acontece nessa data.`}
            </p>
          )}
          <p className="mt-4 text-xs leading-relaxed text-black/50">
            {pix
              ? "Sem fidelidade: o Pix paga 1 mês por vez e você renova só se quiser."
              : "Sem fidelidade: cancele quando quiser em Meus dados e continue no Pro até o fim do período pago."}
            Ao assinar, você concorda com os <Link href="/termos" className="underline">Termos de Serviço</Link>.
          </p>
        </section>

        {/* Pagamento */}
        <section className="rounded-3xl border border-black/10 bg-white p-6 md:p-8">
          <h2 className="flex items-center gap-2 text-lg font-bold"><IconLock className="size-4 text-emerald-600" /> Pagamento seguro</h2>
          <div className="mt-4 grid grid-cols-2 gap-2 rounded-2xl bg-paper p-1.5" role="tablist" aria-label="Forma de pagamento">
            {[
              { href: "/app/checkout", on: !pix, t: "Cartão de crédito", d: "renova sozinho" },
              { href: "/app/checkout?metodo=pix", on: pix, t: "Pix", d: "1 mês por vez" },
            ].map((m) => (
              <Link key={m.t} href={m.href} role="tab" aria-selected={m.on} replace scroll={false}
                className={`rounded-xl px-3 py-2.5 text-center ${m.on ? "bg-white font-bold shadow-sm ring-1 ring-black/10" : "text-black/60 hover:text-black"}`}>
                <span className="block text-[15px]">{m.t}</span>
                <span className="block text-xs font-normal text-black/50">{m.d}</span>
              </Link>
            ))}
          </div>

          {pix ? (
            <div className="mt-5">
              <p className="text-sm text-black/65">
                Gere o QR Code e pague no app do seu banco. O {pro.label} é liberado assim que o Pix for confirmado, normalmente em segundos.
              </p>
              <p className="mt-2 text-sm text-black/65">
                O Pix não renova sozinho: <strong className="text-black">3 dias antes de vencer, mandamos um e-mail</strong> para você renovar.
              </p>
              <form action={payWithPix} className="mt-5">
                <button className="cta w-full rounded-xl bg-brand py-3.5 font-bold text-white hover:bg-brand-dark">Gerar Pix de {formatBRL(price)}</button>
              </form>
            </div>
          ) : (
          <>
          <p className="mt-4 text-sm text-black/60">Não precisa ter conta no Mercado Pago: os dados do cartão vão direto para o Mercado Pago e não ficam com o Postador.</p>
          <div className="mt-4">
            {env.MERCADOPAGO_PUBLIC_KEY ? (
              <CardForm
                publicKey={env.MERCADOPAGO_PUBLIC_KEY}
                amount={price}
                email={user.email}
                submitLabel={chargesToday ? `Pagar ${formatBRL(price)} e assinar` : "Assinar o Pro"}
                action={subscribeProWithCard}
                successUrl="/app/obrigado"
              />
            ) : (
              <p className="text-sm text-black/60">Pagamento indisponível no momento. Tente de novo mais tarde.</p>
            )}
          </div>

          {/* Alternativa: pagar pela conta Mercado Pago (saldo, cartões salvos lá) */}
          <div className="mt-6 border-t border-black/5 pt-5">
            <p className="mb-3 text-sm text-black/60">Tem conta no Mercado Pago e prefere usar ela?</p>
            <Reveal label="Pagar com minha conta Mercado Pago">
              <form action={subscribeProWithMpAccount} className="space-y-3">
                <label className="block text-sm">
                  <span className="text-black/70">E-mail da sua conta Mercado Pago</span>
                  <input type="email" name="payerEmail" required defaultValue={user.email} className="mt-1 w-full rounded-lg border border-black/15 px-3 py-2" />
                  <span className="mt-1 block text-xs text-black/50">Precisa ser o e-mail com que você entra no Mercado Pago. Você vai para a página do Mercado Pago para confirmar.</span>
                </label>
                <button className="w-full rounded-xl border-2 border-[#00b1ea] py-2.5 font-semibold text-[#0a5f87] hover:bg-[#00b1ea]/10">Continuar no Mercado Pago</button>
              </form>
            </Reveal>
          </div>
          </>
          )}
        </section>
      </div>
    </div>
  );
}
