import Link from "next/link";
import { CardForm } from "@/components/billing/CardForm";
import { Reveal } from "@/components/billing/Reveal";
import { Flash } from "@/components/Flash";
import { TwoFactorDisable, TwoFactorSetup } from "@/components/TwoFactorSetup";
import { daysLeft, refreshPendingSubscription } from "@/lib/billing";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { CYCLE_LABEL, formatBRL, FREE_SUMMARY, limitsOf, priceOf, tierSlug, TIERS } from "@/lib/plans";
import { requireWorkspace } from "@/lib/session";
import { cancelPro, changeCardAction } from "../plano/actions";
import { disconnectCanvaAction, requestAccountDeletionAction } from "./actions";
import { canvaConfigured } from "@/lib/canva";
import { canvaBlockReason } from "@/lib/canva-access";

export const metadata = { title: "Meus dados" };

const fmt = (d: Date) => d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
const BRAND: Record<string, string> = { visa: "Visa", master: "Mastercard", amex: "American Express", elo: "Elo", hipercard: "Hipercard" };

// compra: escondida no app de celular (pagamento só pelo site; regra da Play Store).
function Section({ id, title, compra, children }: { id?: string; title: string; compra?: boolean; children: React.ReactNode }) {
  return (
    <section id={id} data-compra={compra ? "" : undefined} className="rounded-3xl border border-black/10 bg-white p-6 md:p-8">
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
  const workspace = refreshed ? await db.workspace.findUniqueOrThrow({ where: { id: ctx.workspace.id } }) : ctx.workspace;
  const plan = workspace.plan;
  const sub = await db.subscription.findUnique({ where: { workspaceId: ctx.workspace.id } });
  const q = await searchParams;
  const canva = canvaConfigured()
    ? { block: canvaBlockReason(workspace), connection: await db.canvaConnection.findUnique({ where: { userId: user.id }, select: { createdAt: true } }) }
    : null;
  const owner = role === "OWNER";
  const isPro = plan === "PRO";
  const active = sub?.status === "AUTHORIZED";
  const paused = sub?.status === "PAUSED";
  const pixUntil = workspace.pixPaidUntil && workspace.pixPaidUntil > new Date() ? workspace.pixPaidUntil : null;
  // Pro só por Pix (sem cartão ativo): mostra o vencimento e o botão de renovar.
  const byPix = isPro && !active && !paused && !!pixUntil;
  const paidUntil = isPro ? sub?.currentPeriodEnd ?? null : null;
  const left = daysLeft(paidUntil);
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

        <Section id="duas-etapas" title="Verificação em duas etapas">
          <Row label="Situação">{user.twoFactorEnabled ? <span className="text-emerald-700">Ativada</span> : "Desativada"}</Row>
          <p className="mt-3 text-sm text-black/60">
            {user.twoFactorEnabled
              ? "Ao entrar com e-mail e senha, o Postador pede também o código do seu app autenticador."
              : "Opcional. Se você ativar, o login com e-mail e senha pede também um código do app autenticador do seu celular. O login com Google não muda."}
          </p>
          <div className="mt-4">
            {user.twoFactorEnabled
              ? <Reveal key="desativar" label="Desativar"><TwoFactorDisable /></Reveal>
              : <Reveal key="ativar" label="Ativar"><TwoFactorSetup /></Reveal>}
          </div>
        </Section>

        <Section title="Assinatura" compra>
          <Row label="Plano">
            {limitsOf(workspace).label}
            {isPro && sub && active ? ` ${CYCLE_LABEL[sub.cycle]} · ${formatBRL(priceOf(sub.tier, sub.cycle))}/${sub.cycle === "YEARLY" ? "ano" : "mês"}` : ""}
            {active && sub.promoMonths > 0 && <span className="block text-xs text-black/55">Com a oferta: {sub.promoMonths === 1 ? "1ª cobrança" : `${sub.promoMonths} primeiras cobranças`} com desconto</span>}
          </Row>
          {owner && isPro && <p className="mt-2 text-sm"><Link href="/app/plano" className="text-brand underline">Trocar de plano ou passar para o anual (2 meses grátis)</Link></p>}
          {byPix && pixUntil && (
            <>
              <Row label="Forma de pagamento">Pix (sem renovação automática)</Row>
              <Row label="Pago até">{fmt(pixUntil)} ({daysLeft(pixUntil) === 1 ? "falta 1 dia" : `faltam ${daysLeft(pixUntil)} dias`})</Row>
              {owner && (
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <Link href={`/app/checkout?metodo=pix&plano=${tierSlug(workspace.tier)}`} className="cta rounded-xl bg-brand px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-dark">Renovar com Pix</Link>
                  <Link href={`/app/checkout?plano=${tierSlug(workspace.tier)}`} className="text-sm text-brand underline">Prefiro renovação automática no cartão</Link>
                </div>
              )}
              <p className="mt-3 text-sm text-black/60">Mandamos um e-mail 3 dias antes de vencer. Renovando antes, o novo mês começa no vencimento.</p>
            </>
          )}
          {isPro && sub && !byPix && (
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
              {plan === "TRIAL"
                ? <>Você está no {limitsOf(workspace).label}{workspace.trialEndsAt ? ` (teste até ${fmt(workspace.trialEndsAt)})` : ""}, sem cartão. </>
                : plan === "FREE"
                  ? <>Você está no plano Grátis: {FREE_SUMMARY}. </>
                  : <>Sua conta está sem plano. Nada foi apagado. </>}
              <Link href="/app/plano" className="text-brand underline">Ver os planos</Link>
            </p>
          )}
          {isPro && !active && !paused && !byPix && (
            <p className="mt-4 text-sm text-black/60">
              Nenhuma nova cobrança será feita. Depois de {paidUntil ? fmt(paidUntil) : "o fim do período"} a conta passa para o plano Grátis, com limites menores, sem apagar nada.{" "}
              <Link href="/app/plano" className="text-brand underline">Assinar de novo</Link>
            </p>
          )}
          {paused && (
            <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">
              O Mercado Pago não conseguiu cobrar seu cartão. Troque a forma de pagamento para continuar no {TIERS[workspace.tier].label}.
            </p>
          )}

          {owner && (active || paused) && (
            <div className="mt-6 space-y-6">
              {env.MERCADOPAGO_PUBLIC_KEY && (
                <Reveal label="Trocar cartão de crédito">
                  <CardForm
                    publicKey={env.MERCADOPAGO_PUBLIC_KEY}
                    amount={sub ? priceOf(sub.tier, sub.cycle) : TIERS.PRO.priceBRL}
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
                    Ao cancelar, você continua no {TIERS[workspace.tier].label} até {paidUntil ? fmt(paidUntil) : "o fim do período pago"} e não é cobrado de novo.
                    Depois, a conta passa para o plano Grátis: nada é apagado, mas o que passar dos limites dele não é publicado.
                  </p>
                  <button className="rounded-full border border-red-300 px-4 py-2 text-sm text-red-700 hover:bg-red-50">Cancelar assinatura</button>
                </form>
              )}
            </div>
          )}
          {!owner && isPro && <p className="mt-4 text-sm text-black/60">Só o dono da conta pode alterar a assinatura.</p>}
        </Section>

        {canva && (
          <Section id="canva" title="Canva">
            {canva.connection ? (
              <>
                <Row label="Conta do Canva">Conectada em {fmt(canva.connection.createdAt)}</Row>
                <p className="mt-2 text-sm text-black/60">Use o botão Editar no Canva ao criar uma publicação.</p>
                <form action={disconnectCanvaAction} className="mt-3">
                  <button className="rounded-xl border border-black/15 px-4 py-2 text-sm font-semibold hover:border-red-600 hover:text-red-600">Desconectar o Canva</button>
                </form>
              </>
            ) : canva.block ? (
              <p className="text-sm text-black/60">{canva.block} <Link href="/app/plano" className="text-brand underline">Ver planos</Link></p>
            ) : (
              <>
                <p className="text-sm text-black/60">Conecte sua conta do Canva para editar as fotos dos posts no Canva e trazer a arte pronta de volta para o Postador.</p>
                <a href="/api/canva/conectar?volta=/app/conta" className="mt-3 inline-block rounded-xl bg-gradient-to-r from-[#00C4CC] to-[#7D2AE8] px-4 py-2 text-sm font-semibold text-white hover:opacity-90">Conectar o Canva</a>
              </>
            )}
          </Section>
        )}

        <Section id="problema" title="Precisa de ajuda?">
          <p className="text-sm text-black/60">
            Conte o que aconteceu em <Link href="/app/suporte" className="text-brand underline">Suporte</Link>. Você recebe um protocolo e a resposta chega no seu e-mail.
          </p>
        </Section>

        <Section id="excluir" title="Excluir minha conta">
          <p className="text-sm text-black/60">
            Apagamos sua conta, as redes conectadas, os tokens, as mídias e o histórico de publicações em até 7 dias,
            e avisamos por e-mail. Assinatura ativa é cancelada junto. Isso não tem volta.
          </p>
          <form action={requestAccountDeletionAction} className="mt-3 flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="confirmo" required /> Quero excluir minha conta e todos os dados
            </label>
            <button className="rounded-xl border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50">Pedir exclusão</button>
          </form>
        </Section>
      </div>
    </div>
  );
}
