import Link from "next/link";
import { CardForm } from "@/components/billing/CardForm";
import { Reveal } from "@/components/billing/Reveal";
import { Flash } from "@/components/Flash";
import { daysLeft, overFreeLimits, refreshPendingSubscription } from "@/lib/billing";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { PLANS, formatBRL } from "@/lib/plans";
import { requireWorkspace } from "@/lib/session";
import { cancelPro, changeCardAction } from "../plano/actions";
import { reportProblem } from "./actions";

export const metadata = { title: "Meus dados" };

const fmt = (d: Date) => d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
const BRAND: Record<string, string> = { visa: "Visa", master: "Mastercard", amex: "American Express", elo: "Elo", hipercard: "Hipercard" };

function Section({ id, title, children }: { id?: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="rounded-3xl border border-black/10 bg-white p-6 md:p-8">
      <h2 className="text-lg font-bold">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap justify-between gap-x-6 gap-y-1 border-b border-black/5 py-2.5 text-sm last:border-0">
      <span className="text-black/55">{label}</span>
      <span className="font-medium">{children}</span>
    </div>
  );
}

export default async function ContaPage({ searchParams }: PageProps<"/app/conta">) {
  const ctx = await requireWorkspace();
  const { user, role } = ctx;
  const refreshed = await refreshPendingSubscription(ctx.workspace.id);
  const plan = refreshed ?? ctx.workspace.plan;
  const sub = await db.subscription.findUnique({ where: { workspaceId: ctx.workspace.id } });
  const q = await searchParams;
  const owner = role === "OWNER";
  const isPro = plan === "PRO";
  const active = sub?.status === "AUTHORIZED";
  const paused = sub?.status === "PAUSED";
  const paidUntil = isPro ? sub?.currentPeriodEnd ?? null : null;
  const left = daysLeft(paidUntil);
  const over = active ? await overFreeLimits(ctx.workspace.id, PLANS.FREE) : null;
  const card = sub?.cardLastFour
    ? `${BRAND[sub.cardBrand ?? ""] ?? "Cartão"} terminado em ${sub.cardLastFour}`
    : "Cartão cadastrado no Mercado Pago";

  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-semibold">Meus dados</h1>
      <Flash ok={q.ok} erro={q.erro} />

      <div className="mt-6 space-y-6">
        <Section title="Sua conta">
          <Row label="Nome">{user.name || "—"}</Row>
          <Row label="E-mail">{user.email}</Row>
          <Row label="Cliente desde">{fmt(new Date(user.createdAt))}</Row>
          <p className="mt-4 text-sm">
            <Link href="/esqueci-senha" className="text-brand underline">Trocar minha senha</Link>
          </p>
        </Section>

        <Section title="Assinatura">
          <Row label="Plano">{PLANS[plan].label}{isPro ? ` · ${formatBRL(PLANS.PRO.priceBRL)}/mês` : ""}</Row>
          {isPro && sub && (
            <>
              <Row label="Situação">
                {active ? <span className="text-emerald-700">Ativa</span>
                  : paused ? <span className="text-red-700">Pagamento recusado</span>
                  : <span className="text-amber-700">Cancelada</span>}
              </Row>
              {paidUntil && (
                <Row label="Período pago">
                  até {fmt(paidUntil)} ({left === 1 ? "falta 1 dia" : `faltam ${left} dias`})
                </Row>
              )}
              {active && paidUntil && <Row label="Próxima cobrança">{fmt(paidUntil)}</Row>}
              {(active || paused) && <Row label="Forma de pagamento">{card}</Row>}
            </>
          )}

          {!isPro && (
            <p className="mt-4 text-sm text-black/60">
              Você está no plano Grátis. <Link href="/app/plano" className="text-brand underline">Conheça o Pro</Link>
            </p>
          )}
          {isPro && !active && !paused && (
            <p className="mt-4 text-sm text-black/60">
              Nenhuma nova cobrança será feita. Depois de {paidUntil ? fmt(paidUntil) : "o fim do período"} a conta volta para o Grátis, sem apagar nada.{" "}
              <Link href="/app/plano" className="text-brand underline">Assinar de novo</Link>
            </p>
          )}
          {paused && (
            <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">
              O Mercado Pago não conseguiu cobrar seu cartão. Troque a forma de pagamento para continuar no Pro.
            </p>
          )}

          {owner && (active || paused) && (
            <div className="mt-6 space-y-6">
              {env.MERCADOPAGO_PUBLIC_KEY && (
                <Reveal label="Trocar cartão de crédito">
                  <CardForm
                    publicKey={env.MERCADOPAGO_PUBLIC_KEY}
                    amount={PLANS.PRO.priceBRL}
                    email={user.email}
                    submitLabel="Salvar novo cartão"
                    action={changeCardAction}
                    successUrl="/app/conta?ok=Cart%C3%A3o+atualizado."
                  />
                </Reveal>
              )}
              {active && (
                <form action={cancelPro} className="border-t border-black/5 pt-5">
                  <p className="mb-3 text-sm text-black/60">
                    Ao cancelar, você continua no Pro até {paidUntil ? fmt(paidUntil) : "o fim do período pago"} e não é cobrado de novo.
                    {over && (over.companies > 0 || over.accounts > 0) &&
                      ` Depois, nada é apagado, mas acima do limite do Grátis (${PLANS.FREE.maxCompanies} empresas, ${PLANS.FREE.maxSocialAccounts} contas) não dá para criar itens novos.`}
                  </p>
                  <button className="rounded-full border border-red-300 px-4 py-2 text-sm text-red-700 hover:bg-red-50">Cancelar assinatura</button>
                </form>
              )}
            </div>
          )}
          {!owner && isPro && <p className="mt-4 text-sm text-black/60">Só o dono da conta pode alterar a assinatura.</p>}
        </Section>

        <Section id="problema" title="Reportar um problema">
          <form action={reportProblem} className="space-y-3">
            <textarea
              name="mensagem" required minLength={5} maxLength={4000} rows={5}
              placeholder="Conte o que aconteceu: em qual tela, qual rede, o que você esperava..."
              className="w-full rounded-xl border border-black/15 px-3 py-2 text-sm"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-black/50">Respondemos no seu e-mail ({user.email}).</span>
              <button className="rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-dark">Enviar</button>
            </div>
          </form>
        </Section>
      </div>
    </div>
  );
}
