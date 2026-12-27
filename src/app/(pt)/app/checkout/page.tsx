import Link from "next/link";
import { redirect } from "next/navigation";
import { CardForm } from "@/components/billing/CardForm";
import { Reveal } from "@/components/billing/Reveal";
import { Flash } from "@/components/Flash";
import { planFeatures } from "@/components/PlanCard";
import { IconCheck, IconLock } from "@/components/site/icons";
import { firstChargeDate } from "@/lib/billing";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { pixPeriodStart } from "@/lib/pix";
import { CYCLE_LABEL, CYCLE_MONTHS, TIERS, cycleSlug, formatBRL, parseCycle, parseTier, priceOf, tierSlug, yearlySavings } from "@/lib/plans";
import { activePromo, promoFor, promoPeriod, promoPrice, promoPriceText } from "@/lib/promo";
import { requireWorkspace } from "@/lib/session";
import { payWithPix, subscribeProWithCard, subscribeProWithMpAccount } from "../plano/actions";

export const metadata = { title: "Checkout" };

const fmt = (d: Date) => d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
const addMonths = (d: Date, months: number) => {
  const n = new Date(d);
  n.setMonth(n.getMonth() + months);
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

// Página de checkout: resumo da compra à esquerda, cartão (formulário do Mercado Pago) ou Pix à direita.
// ?plano=pro|pro-ia&ciclo=mensal|anual&metodo=pix
export default async function CheckoutPage({ searchParams }: PageProps<"/app/checkout">) {
  const q = await searchParams;
  const { user, workspace, role } = await requireWorkspace();
  if (role !== "OWNER") redirect("/app/plano?erro=S%C3%B3+o+dono+da+conta+pode+assinar.");
  const sub = await db.subscription.findUnique({ where: { workspaceId: workspace.id } });
  const choice = { tier: parseTier(q.plano), cycle: parseCycle(q.ciclo) };
  const active = sub?.status === "AUTHORIZED";
  // Já assina exatamente este plano: nada a comprar aqui.
  if (active && sub.tier === choice.tier && sub.cycle === choice.cycle) redirect("/app/conta");

  const pro = TIERS[choice.tier];
  const fullPrice = priceOf(choice.tier, choice.cycle);
  const months = CYCLE_MONTHS[choice.cycle];
  const yearly = choice.cycle === "YEARLY";
  const now = new Date();
  // Com assinatura ativa no cartão, a troca de plano é só no cartão (o Pix não convive com ela).
  const pix = q.metodo === "pix" && !active;
  const ws = { ...workspace, subscription: sub };
  // Cartão: quem ainda tem dias pagos (cartão cancelado, Pix ou teste grátis do Pro) só é cobrado quando eles acabarem.
  const firstCharge = firstChargeDate(ws, choice, now) ?? now;
  const chargesToday = firstCharge === now;
  // Pix: paga hoje; o período começa no fim do que já estiver pago (ou do teste grátis do Pro).
  const pixStart = pixPeriodStart(ws, choice.tier, now);
  const periodStart = pix ? pixStart : firstCharge;
  const statement = env.MERCADOPAGO_STATEMENT_NAME;
  const qs = (extra: Record<string, string> = {}) =>
    `/app/checkout?${new URLSearchParams({ plano: tierSlug(choice.tier), ciclo: cycleSlug(choice.cycle), ...extra })}`;
  const switching = active && sub;
  // Oferta com desconto: só no plano dela e no mensal; vale no cartão (meses seguidos) e no Pix (mês a mês).
  const promo = promoFor(workspace, choice);
  // Cupom guardado para este plano, mas a pessoa está no anual: avisa que ele vale no mensal.
  const saved = activePromo(workspace);
  const monthlyPromo = yearly && saved?.tier === choice.tier ? saved : null;
  const price = promo ? promoPrice(promo) : fullPrice;
  const promoMonths = promo ? promoPeriod(promo.monthsLeft) : "";

  return (
    <div className="max-w-5xl">
      <Link href="/app/plano" className="text-sm text-black/55 hover:text-black">← Voltar aos planos</Link>
      <h1 className="mt-3 text-2xl font-semibold">{switching ? "Trocar de plano" : "Finalizar assinatura"}</h1>
      <Flash erro={q.erro} />
      {promo && (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl bg-[#FF4D1A] px-5 py-4 text-white">
          <span className="rounded-lg bg-white px-2.5 py-1 text-sm font-black text-[#FF4D1A]">-{promo.percentOff}%</span>
          <p className="font-bold">
            Cupom {promo.code} aplicado: {promoPriceText(promo, promo.monthsLeft)}
            {pix ? (promo.monthsLeft === 1 ? ", pago com Pix" : ", pagos com Pix") : ""}. Depois, {formatBRL(fullPrice)}/mês.
          </p>
        </div>
      )}
      {monthlyPromo && (
        <p className="mt-4 rounded-2xl bg-[#FFF3EB] px-5 py-4 text-sm text-[#7A2E0B]">
          Seu cupom <strong>{monthlyPromo.code}</strong> ({monthlyPromo.percentOff}% off {promoPeriod(monthlyPromo.monthsLeft)}) vale no plano mensal. No anual, o desconto já são os 2 meses grátis.
        </p>
      )}

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        {/* Resumo da compra */}
        <section className="rounded-3xl border border-black/10 bg-white p-6 md:p-8">
          <h2 className="text-lg font-bold">Resumo da compra</h2>
          <div className="mt-4 rounded-2xl bg-paper p-4">
            <p className="font-bold">Postador.site {pro.label} {CYCLE_LABEL[choice.cycle]}</p>
            <ul className="mt-3 space-y-2 text-sm text-black/75">
              {planFeatures(pro).map((f) => (
                <li key={f} className="flex gap-2"><IconCheck className="mt-0.5 size-4 flex-none text-brand" />{f}</li>
              ))}
            </ul>
          </div>

          {/* Trocar entre mensal e anual sem sair do checkout */}
          <div className="mt-4 grid grid-cols-2 gap-2 rounded-2xl bg-paper p-1.5" role="tablist" aria-label="Forma de cobrança">
            {(["MONTHLY", "YEARLY"] as const).map((c) => (
              <Link key={c} role="tab" aria-selected={choice.cycle === c} replace scroll={false}
                href={`/app/checkout?${new URLSearchParams({ plano: tierSlug(choice.tier), ciclo: cycleSlug(c), ...(pix ? { metodo: "pix" } : {}) })}`}
                className={`rounded-xl px-3 py-2 text-center text-sm ${choice.cycle === c ? "bg-white font-bold shadow-sm ring-1 ring-black/10" : "text-black/60 hover:text-black"}`}>
                {c === "MONTHLY" ? `Mensal · ${formatBRL(priceOf(choice.tier, c))}` : `Anual · ${formatBRL(priceOf(choice.tier, c))}`}
                {c === "YEARLY" && <span className="block text-xs font-semibold text-emerald-700">2 meses grátis</span>}
              </Link>
            ))}
          </div>

          <div className="mt-4 divide-y divide-black/5">
            <Line label="Plano">{pro.label} {CYCLE_LABEL[choice.cycle]}</Line>
            {promo ? (
              <>
                <Line label="Valor"><s className="mr-1.5 text-black/40">{formatBRL(fullPrice)}</s>{formatBRL(price)}/mês</Line>
                <Line label="Oferta">{promo.percentOff}% off {promoMonths}{pix ? " (1 mês por Pix)" : `, depois ${formatBRL(fullPrice)}/mês`}</Line>
              </>
            ) : (
              <Line label="Valor">{formatBRL(price)}/{yearly ? "ano" : "mês"}</Line>
            )}
            {yearly && <Line label="Economia">{formatBRL(yearlySavings(choice.tier))} (12 meses pelo preço de 10)</Line>}
            <Line label="Forma de pagamento">{pix ? "Pix" : "Cartão de crédito"}</Line>
            <Line label="Prazo contratado">
              {pix ? `${months === 1 ? "1 mês" : "12 meses"}, sem renovação automática` : `${months === 1 ? "1 mês" : "12 meses"}, renovado automaticamente`}
            </Line>
            <Line label="Período">
              {fmt(periodStart)} a {fmt(addMonths(periodStart, months))}
            </Line>
            {pix ? (
              <Line label="Renovação">aviso por e-mail 3 dias antes de vencer</Line>
            ) : (
              <>
                <Line label="Próximas cobranças">
                  {yearly
                    ? `a cada 12 meses (próxima em ${fmt(addMonths(firstCharge, 12))}), até você cancelar`
                    : `todo dia ${firstCharge.toLocaleDateString("pt-BR", { day: "numeric", timeZone: "America/Sao_Paulo" })}, até você cancelar`}
                </Line>
                <Line label="Nome na fatura do cartão">{statement}</Line>
              </>
            )}
            <Line label="Cliente">{user.email}</Line>
            <Line label={pix || chargesToday ? "Total hoje" : `Total em ${fmt(firstCharge)}`} strong>{formatBRL(price)}</Line>
          </div>

          {pix && periodStart > now && (
            <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm">
              Você já tem acesso até {fmt(periodStart)}. O período pago agora começa nessa data: você não perde nenhum dia.
              {workspace.plan === "PRO" && workspace.tier !== choice.tier ? ` (Os dias que sobravam do ${TIERS[workspace.tier].label} foram convertidos pelo preço.)` : ""}
            </p>
          )}
          {!pix && !chargesToday && (
            <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm">
              {workspace.plan === "TRIAL" && firstCharge === workspace.trialEndsAt
                ? `Seu teste grátis vai até ${fmt(firstCharge)}. Nada é cobrado hoje: a primeira cobrança acontece nessa data.`
                : workspace.tier !== choice.tier
                  ? `Os dias que você já pagou do ${TIERS[workspace.tier].label} viram dias do ${pro.label} (convertidos pelo preço), até ${fmt(firstCharge)}. Nada é cobrado hoje: a primeira cobrança acontece nessa data.`
                  : `Você já tem o ${pro.label} pago até ${fmt(firstCharge)}. Nada é cobrado hoje: a primeira cobrança acontece nessa data.`}
            </p>
          )}
          {workspace.plan === "TRIAL" && choice.tier !== "PRO" && (
            <p className="mt-3 rounded-lg bg-brand-soft p-3 text-sm">O {pro.label} começa hoje, com todos os limites do plano pago. Por isso a cobrança é feita na hora, sem esperar o fim do teste.</p>
          )}
          {switching && (
            <p className="mt-3 rounded-lg bg-brand-soft p-3 text-sm">
              Sua assinatura atual ({TIERS[sub.tier].label} {CYCLE_LABEL[sub.cycle]}) será cancelada assim que a nova for confirmada, sem cobrança em dobro.
            </p>
          )}
          <p className="mt-4 text-xs leading-relaxed text-black/50">
            {pix
              ? `Sem fidelidade: o Pix paga ${months === 1 ? "1 mês" : "12 meses"} por vez e você renova só se quiser. `
              : "Sem fidelidade: cancele quando quiser em Meus dados e continue no plano até o fim do período pago. "}
            Ao assinar, você concorda com os <Link href="/termos" className="underline">Termos de Serviço</Link>.
          </p>
        </section>

        {/* Pagamento */}
        <section className="rounded-3xl border border-black/10 bg-white p-6 md:p-8">
          <h2 className="flex items-center gap-2 text-lg font-bold"><IconLock className="size-4 text-emerald-600" /> Pagamento seguro</h2>
          <div className="mt-4 grid grid-cols-2 gap-2 rounded-2xl bg-paper p-1.5" role="tablist" aria-label="Forma de pagamento">
            {[
              { href: qs(), on: !pix, t: "Cartão de crédito", d: "renova sozinho" },
              ...(switching ? [] : [{ href: qs({ metodo: "pix" }), on: pix, t: "Pix", d: yearly ? "12 meses de uma vez" : "1 mês por vez" }]),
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
                <input type="hidden" name="plano" value={tierSlug(choice.tier)} />
                <input type="hidden" name="ciclo" value={cycleSlug(choice.cycle)} />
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
                submitLabel={chargesToday ? `Pagar ${formatBRL(price)} e assinar` : `Assinar o ${pro.label}`}
                action={subscribeProWithCard}
                extra={{ plano: tierSlug(choice.tier), ciclo: cycleSlug(choice.cycle) }}
                successUrl="/app/obrigado"
              />
            ) : (
              <p className="text-sm text-black/60">Pagamento indisponível no momento. Tente de novo mais tarde.</p>
            )}
          </div>

          {/* Alternativa: pagar pela conta Mercado Pago (saldo, cartões salvos lá) */}
          {!switching && <div className="mt-6 border-t border-black/5 pt-5">
            <p className="mb-3 text-sm text-black/60">Tem conta no Mercado Pago e prefere usar ela?</p>
            <Reveal label="Pagar com minha conta Mercado Pago">
              <form action={subscribeProWithMpAccount} className="space-y-3">
                <input type="hidden" name="plano" value={tierSlug(choice.tier)} />
                <input type="hidden" name="ciclo" value={cycleSlug(choice.cycle)} />
                <label className="block text-sm">
                  <span className="text-black/70">E-mail da sua conta Mercado Pago</span>
                  <input type="email" name="payerEmail" required defaultValue={user.email} className="mt-1 w-full rounded-lg border border-black/15 px-3 py-2" />
                  <span className="mt-1 block text-xs text-black/50">Precisa ser o e-mail com que você entra no Mercado Pago. Você vai para a página do Mercado Pago para confirmar.</span>
                </label>
                <button className="w-full rounded-xl border-2 border-[#00b1ea] py-2.5 font-semibold text-[#0a5f87] hover:bg-[#00b1ea]/10">Continuar no Mercado Pago</button>
              </form>
            </Reveal>
          </div>}
          </>
          )}
        </section>
      </div>
    </div>
  );
}
