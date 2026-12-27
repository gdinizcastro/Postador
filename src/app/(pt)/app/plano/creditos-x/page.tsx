import Link from "next/link";
import { notFound } from "next/navigation";
import { CardForm } from "@/components/billing/CardForm";
import { PlanTabs } from "@/components/billing/PlanTabs";
import { Flash } from "@/components/Flash";
import { PlatformIcon } from "@/components/PlatformIcon";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { X_ENABLED } from "@/lib/features";
import { formatDateTime } from "@/lib/format";
import { canUseXCredits, formatBRL } from "@/lib/plans";
import { requireWorkspace } from "@/lib/session";
import { can, permissionMessage } from "@/lib/team-shared";
import { packsOffer, refreshXRecharge, xCreditBalance } from "@/lib/x-credits";
import { X_PACK } from "@/lib/x-credits-pack";
import { formatCredits, X_ENTRY_LABEL, X_LINK_POST_CREDITS, X_POST_CREDITS } from "@/lib/x-credits-shared";
import { buyXCreditsPix, cancelXRechargeAction, startXRechargeAction } from "./actions";

export const metadata = { title: "Créditos do X" };

const fmt = (d: Date) => d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
const box = "rounded-3xl border border-black/10 bg-white p-6";
const packsLabel = (n: number) => `${n} ${n === 1 ? "pacote" : "pacotes"} · ${formatCredits(packsOffer(n).credits)} · ${formatBRL(packsOffer(n).amount)}`;
const PACKS = Array.from({ length: X_PACK.max }, (_, i) => i + 1);

// Saldo, compra avulsa (Pix), recarga mensal (cartão) e extrato dos créditos do X.
// ?recarga=<pacotes> abre o formulário do cartão com o valor certo.
export default async function CreditosXPage({ searchParams }: PageProps<"/app/plano/creditos-x">) {
  const { user, workspace, role } = await requireWorkspace();
  const q = await searchParams;
  let sub = await db.xCreditSubscription.findUnique({ where: { workspaceId: workspace.id } });
  if (!X_ENABLED && sub?.status !== "AUTHORIZED" && sub?.status !== "PAUSED") notFound();
  // Recarga sem nenhuma cobrança confirmada ainda: confere no Mercado Pago ao abrir a tela.
  if (sub && (sub.status === "PENDING" || q.ativada)) {
    await refreshXRecharge(sub.externalId).catch((e) => console.error("[x-creditos] falha ao conferir recarga", e));
    sub = await db.xCreditSubscription.findUnique({ where: { workspaceId: workspace.id } });
  }
  const [{ balance, reserved, available }, entries, account] = await Promise.all([
    xCreditBalance(workspace.id),
    db.xCreditEntry.findMany({ where: { workspaceId: workspace.id }, orderBy: { createdAt: "desc" }, take: 50 }),
    db.socialAccount.findFirst({ where: { platform: "X", company: { workspaceId: workspace.id } }, select: { id: true } }),
  ]);
  const billing = can(role, "billing");
  const canBuy = billing && canUseXCredits(workspace.plan) && X_ENABLED;
  const recharging = sub?.status === "AUTHORIZED" || sub?.status === "PAUSED";
  const packs = PACKS.includes(Number(q.recarga)) ? Number(q.recarga) : null;

  return (
    <div className="max-w-4xl">
      <PlanTabs current="x" />
      <div className="flex items-center gap-3">
        <PlatformIcon platform="X" size="lg" />
        <h1 className="text-2xl font-black tracking-tight">Créditos do X</h1>
      </div>
      <p className="mt-2 text-sm text-black/60">
        O X cobra por cada post enviado por aplicativos. Por isso ele funciona com créditos, comprados à parte do plano.{" "}
        <Link href="/entenda-cobranca-x" className="font-semibold text-brand underline">Entenda essa cobrança</Link>
      </p>
      <Flash ok={q.ok} erro={q.erro} />
      {q.ativada && <p role="status" className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">Recarga mensal ativada. Os créditos entram assim que o Mercado Pago confirmar a primeira cobrança (pode levar cerca de 1 hora).</p>}

      <section className={`${box} mt-6 grid gap-6 sm:grid-cols-[1fr_1.3fr]`}>
        <div>
          <p className="text-sm text-black/55">Seu saldo</p>
          <p className="mt-1 text-5xl font-black tracking-tight">{balance.toLocaleString("pt-BR")}</p>
          <p className="text-sm text-black/55">{balance === 1 ? "crédito" : "créditos"}, sem prazo para usar</p>
          {reserved > 0 && <p className="mt-2 text-sm text-black/65">{formatCredits(reserved)} para posts já agendados · <strong>{available.toLocaleString("pt-BR")} livres</strong></p>}
        </div>
        <dl className="grid grid-cols-2 gap-3 text-sm">
          {[
            { t: "Post comum", c: X_POST_CREDITS },
            { t: "Post com link", c: X_LINK_POST_CREDITS },
          ].map(({ t, c }) => (
            <div key={t} className="rounded-2xl bg-paper p-4">
              <dt className="font-semibold">{t}</dt>
              <dd className="mt-1 text-2xl font-black">{c}<span className="ml-1 text-xs font-medium text-black/55">créditos</span></dd>
              <dd className="mt-1 text-xs text-black/55">seu saldo livre dá para {Math.floor(available / c).toLocaleString("pt-BR")}</dd>
            </div>
          ))}
        </dl>
      </section>

      {balance > 0 && !account && X_ENABLED && (
        <p className="mt-4 rounded-2xl bg-brand-soft p-4 text-sm">Você já tem créditos. <Link href="/app/contas" className="font-semibold text-brand underline">Conecte sua conta do X</Link> para começar a publicar.</p>
      )}
      {!billing && <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm">{permissionMessage("billing")}</p>}
      {billing && !canUseXCredits(workspace.plan) && <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm">Para comprar e usar créditos do X, <Link href="/app/plano" className="font-semibold underline">assine um plano</Link>.</p>}

      {(canBuy || (billing && recharging)) && (
        <div className="mt-6 grid items-start gap-6 md:grid-cols-2">
          {canBuy && (
            <section className={box}>
              <h2 className="text-lg font-bold">Comprar quando quiser</h2>
              <p className="mt-1 text-sm text-black/60">Pague com Pix e receba os créditos assim que o pagamento cair. Pode comprar quantas vezes precisar.</p>
              <form action={buyXCreditsPix} className="mt-4 space-y-3">
                <label className="block text-sm font-medium">Quantidade
                  <select name="pacotes" defaultValue="1" className="mt-1 w-full rounded-lg border border-black/15 px-3 py-2 font-normal">
                    {PACKS.map((n) => <option key={n} value={n}>{packsLabel(n)}</option>)}
                  </select>
                </label>
                <button className="cta w-full rounded-xl bg-brand py-3 font-bold text-white hover:bg-brand-dark">Comprar com Pix</button>
              </form>
            </section>
          )}
          <section className={box}>
            <h2 className="text-lg font-bold">Recarga mensal</h2>
            {recharging && sub ? (
              <>
                <p className="mt-1 text-sm text-black/65">
                  {sub.status === "AUTHORIZED"
                    ? <><strong className="text-emerald-700">Ativa:</strong> {formatCredits(sub.credits)} por {formatBRL(sub.amountCents / 100)} todo mês{sub.cardLastFour ? `, no cartão terminado em ${sub.cardLastFour}` : ""}.</>
                    : <><strong className="text-red-700">Pagamento recusado.</strong> Cancele e ative de novo com outro cartão.</>}
                  {sub.status === "AUTHORIZED" && sub.currentPeriodEnd ? ` Próxima cobrança em ${fmt(sub.currentPeriodEnd)}.` : ""}
                </p>
                <p className="mt-2 text-sm text-black/60">O que sobrar de um mês se soma ao próximo.</p>
                <form action={cancelXRechargeAction} className="mt-4">
                  <button className="rounded-full border border-red-300 px-4 py-2 text-sm text-red-700 hover:bg-red-50">Cancelar recarga mensal</button>
                </form>
              </>
            ) : (
              <>
                <p className="mt-1 text-sm text-black/60">Receba créditos todo mês no cartão de crédito, numa cobrança separada da do plano. Cancele quando quiser e fique com os créditos que já entraram.</p>
                <form className="mt-4 space-y-3">
                  <label className="block text-sm font-medium">Quantidade por mês
                    <select name="recarga" defaultValue={packs ?? 1} key={packs ?? 1} className="mt-1 w-full rounded-lg border border-black/15 px-3 py-2 font-normal">
                      {PACKS.map((n) => <option key={n} value={n}>{packsLabel(n)}/mês</option>)}
                    </select>
                  </label>
                  <button className="w-full rounded-xl border-2 border-brand py-2.5 font-bold text-brand hover:bg-brand-soft">{packs ? "Mudar quantidade" : "Continuar com cartão"}</button>
                </form>
                {packs && (
                  <div className="mt-5 border-t border-black/5 pt-5">
                    <p className="mb-3 text-sm font-semibold">{packsLabel(packs)} por mês</p>
                    {env.MERCADOPAGO_PUBLIC_KEY ? (
                      <CardForm key={packs} publicKey={env.MERCADOPAGO_PUBLIC_KEY} amount={packsOffer(packs).amount} email={user.email}
                        submitLabel={`Ativar por ${formatBRL(packsOffer(packs).amount)}/mês`} action={startXRechargeAction}
                        extra={{ pacotes: packs }} successUrl="/app/plano/creditos-x?ativada=1" />
                    ) : <p className="text-sm text-black/60">Pagamento indisponível no momento. Tente de novo mais tarde.</p>}
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      )}

      <section className={`${box} mt-6`}>
        <h2 className="text-lg font-bold">Extrato</h2>
        <p className="text-xs text-black/50">{entries.length === 50 ? "Últimos 50 movimentos" : ""}</p>
        <div className="mt-2">
          {entries.length === 0 ? <p className="text-sm text-black/55">Nenhum movimento ainda.</p> : (
            <ul className="divide-y divide-black/5 text-sm">
              {entries.map((e) => (
                <li key={e.id} className="flex items-baseline justify-between gap-4 py-2.5">
                  <span className="min-w-0">
                    <span className="block font-medium">{X_ENTRY_LABEL[e.kind]}</span>
                    <span className="block truncate text-xs text-black/50">{formatDateTime(e.createdAt)}{e.note && e.kind !== "ADMIN" ? ` · ${e.note}` : ""}</span>
                  </span>
                  <strong className={`flex-none ${e.delta > 0 ? "text-emerald-700" : ""}`}>{e.delta > 0 ? "+" : ""}{e.delta.toLocaleString("pt-BR")}</strong>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
