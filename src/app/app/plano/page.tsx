import Link from "next/link";
import { CycleSwitch, FreePlanStrip, PlanCard } from "@/components/PlanCard";
import { PlanTabs } from "@/components/billing/PlanTabs";
import { daysLeft, refreshPendingSubscription } from "@/lib/billing";
import { db } from "@/lib/db";
import { AGENCY_ENABLED, CYCLE_LABEL, FREE_LIMITS, TIER_ORDER, TIERS, TRIAL_DAYS, TRIALS, cycleSlug, formatBRL, tierOf, tierSlug } from "@/lib/plans";
import { activePromo, promoPriceText } from "@/lib/promo";
import { requireWorkspace } from "@/lib/session";
import type { BillingCycle, PlanTier } from "@/generated/prisma/enums";
import { startAgencyTrialAction, startAiTrialAction } from "./actions";

export const metadata = { title: "Plano" };

const fmt = (d: Date) => d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
const faltam = (n: number) => (n === 1 ? "falta 1 dia" : `faltam ${n} dias`);
const checkout = (t: PlanTier, c: BillingCycle) => `/app/checkout?plano=${tierSlug(t)}&ciclo=${cycleSlug(c)}`;

export default async function PlanoPage({ searchParams }: PageProps<"/app/plano">) {
  const ctx = await requireWorkspace();
  const { role } = ctx;
  // Se o aviso do Mercado Pago ainda não chegou, confere direto na API ao abrir esta tela.
  const refreshed = await refreshPendingSubscription(ctx.workspace.id);
  const workspace = refreshed ? await db.workspace.findUniqueOrThrow({ where: { id: ctx.workspace.id } }) : ctx.workspace;
  const sub = await db.subscription.findUnique({ where: { workspaceId: workspace.id } });
  const q = await searchParams;
  const erro = typeof q.erro === "string" ? q.erro : null;
  const ok = typeof q.ok === "string" ? q.ok : null;
  const now = new Date();
  const isPaid = workspace.plan === "PRO";
  const inTrial = workspace.plan === "TRIAL";
  const active = sub?.status === "AUTHORIZED";
  const current = tierOf(workspace, now);
  const inAiTrial = inTrial && current === "PRO_AI";
  const inAgencyTrial = inTrial && current === "AGENCY";
  const canAiTrial = inTrial && !workspace.aiTrialEndsAt && !inAgencyTrial;
  const canAgencyTrial = AGENCY_ENABLED && inTrial && !workspace.agencyTrialEndsAt;
  // Cancelou (ou o pagamento falhou), mas ainda está dentro do período pago.
  const ending = isPaid && !active && sub?.currentPeriodEnd && sub.currentPeriodEnd > now ? sub.currentPeriodEnd : null;
  const owner = role === "OWNER";
  const coupon = !active ? activePromo(workspace) : null;
  const pixUntil = isPaid && !active && workspace.pixPaidUntil && workspace.pixPaidUntil > now ? workspace.pixPaidUntil : null;

  // Botões de cada card (mensal e anual trocam pelo seletor, sem JavaScript).
  function actions(tier: PlanTier) {
    if (!owner) return <p className="mt-auto text-sm text-black/60">Só o dono da conta pode alterar o plano.</p>;
    const mine = (c: BillingCycle) => active && sub?.tier === tier && sub.cycle === c;
    const button = (c: BillingCycle) =>
      mine(c) ? (
        <Link href="/app/conta" className="block w-full rounded-xl border border-black/15 py-3 text-center text-sm font-semibold">Seu plano atual · Gerenciar</Link>
      ) : (
        <Link href={checkout(tier, c)} className="cta block w-full rounded-xl bg-brand py-3 text-center font-bold text-white hover:bg-brand-dark">
          {active ? `Trocar para o ${TIERS[tier].label} ${CYCLE_LABEL[c]}` : isPaid && workspace.tier === tier ? "Renovar" : "Quero esse"}
        </Link>
      );
    return (
      <div className="mt-auto space-y-3">
        <div className="cycle-m">{button("MONTHLY")}</div>
        <div className="cycle-y">{button("YEARLY")}</div>
        <p className="text-center text-xs text-black/50">Cartão de crédito (renova sozinho) ou Pix.</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl">
      <PlanTabs current="plano" />
      <h1 className="text-2xl font-black tracking-tight">Seu plano</h1>
      {erro && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">{erro}</p>}
      {ok && <p className="mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-800">{ok}</p>}
      {q.retorno && !active && (
        <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm">Recebemos seu retorno do Mercado Pago. Assim que o pagamento for confirmado, o plano é liberado automaticamente (costuma levar poucos minutos). Atualize esta página para ver.</p>
      )}
      {q.retorno && active && (
        <p className="mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-800">Pagamento confirmado. Seu plano {TIERS[sub.tier].label} está ativo!</p>
      )}

      {coupon && (
        <p className="mt-4 rounded-2xl bg-[#FFF3EB] p-4 text-sm text-[#7A2E0B]">
          <strong>Cupom {coupon.code} guardado na sua conta.</strong> Ao assinar o {TIERS[coupon.tier].label} mensal, você paga {promoPriceText(coupon, coupon.monthsLeft)}, em vez de {formatBRL(TIERS[coupon.tier].priceBRL)}. O desconto entra sozinho no pagamento.
        </p>
      )}

      {inTrial && (
        <div className="mt-4 rounded-2xl bg-brand-soft p-4 text-sm">
          {inAgencyTrial ? (
            <p className="font-bold">Você está no teste grátis do {TIERS.AGENCY.label}: {faltam(daysLeft(workspace.agencyTrialEndsAt))} (até {fmt(workspace.agencyTrialEndsAt!)}).
              {workspace.trialEndsAt && workspace.trialEndsAt > workspace.agencyTrialEndsAt! ? ` Depois, o teste do ${TIERS.PRO.label} continua até ${fmt(workspace.trialEndsAt)}.` : ""}</p>
          ) : inAiTrial ? (
            <p className="font-bold">Você está no teste grátis do {TIERS.PRO_AI.label}: {faltam(daysLeft(workspace.aiTrialEndsAt))} (até {fmt(workspace.aiTrialEndsAt!)}).
              {workspace.trialEndsAt && workspace.trialEndsAt > workspace.aiTrialEndsAt! ? ` Depois, o teste do ${TIERS.PRO.label} continua até ${fmt(workspace.trialEndsAt)}.` : ""}</p>
          ) : (
            <p className="font-bold">Você está no teste grátis do {TIERS.PRO.label}: {faltam(daysLeft(workspace.trialEndsAt))}{workspace.trialEndsAt ? ` (até ${fmt(workspace.trialEndsAt)})` : ""}.</p>
          )}
          <p className="mt-1 text-black/65">
            Nada é cobrado sem você assinar: se não assinar, a conta passa para o plano {FREE_LIMITS.label} no fim do teste. Assinando o {TIERS.PRO.label} agora, os dias de teste continuam grátis e a primeira cobrança só acontece quando o teste acabar.
            {AGENCY_ENABLED ? `O ${TIERS.PRO_AI.label} e o ${TIERS.AGENCY.label} são cobrados` : `O ${TIERS.PRO_AI.label} é cobrado`} no dia da assinatura.
          </p>
        </div>
      )}

      {canAiTrial && owner && (
        <div className={`mt-4 flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 p-5 ${q.testar === "pro-ia" ? "border-brand bg-white shadow-[0_14px_30px_rgba(10,108,240,.18)]" : "border-brand/30 bg-white"}`}>
          <div className="max-w-xl">
            <p className="text-lg font-extrabold">Teste o {TIERS.PRO_AI.label} por {TRIAL_DAYS.PRO_AI} dias grátis</p>
            <p className="mt-1 text-sm text-black/65">
              Crie imagens ({TRIALS.PRO_AI.aiImagesPerMonth}), vídeos curtos ({TRIALS.PRO_AI.aiVideosPerMonth}) e análises da concorrência ({TRIALS.PRO_AI.aiAnalysesPerMonth}) com IA durante o teste (menos usos que no plano pago, por ser teste).
              Sem cartão. Depois dos {TRIAL_DAYS.PRO_AI} dias você volta ao teste do {TIERS.PRO.label}, se ainda houver dias. Só dá para ativar uma vez.
            </p>
          </div>
          <form action={startAiTrialAction}>
            <button className="cta rounded-xl bg-brand px-5 py-3 font-bold text-white hover:bg-brand-dark">Ativar {TRIAL_DAYS.PRO_AI} dias grátis</button>
          </form>
        </div>
      )}

      {canAgencyTrial && owner && (
        <div className={`mt-4 flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 p-5 ${q.testar === "agencia" ? "border-brand bg-white shadow-[0_14px_30px_rgba(10,108,240,.18)]" : "border-brand/30 bg-white"}`}>
          <div className="max-w-xl">
            <p className="text-lg font-extrabold">Teste o {TIERS.AGENCY.label} por {TRIAL_DAYS.AGENCY} dias grátis</p>
            <p className="mt-1 text-sm text-black/65">
              Até {TIERS.AGENCY.maxCompanies} empresas, equipe de até {TIERS.AGENCY.maxTeamMembers} pessoas e aprovação dos posts pelo cliente, com o estúdio de IA
              ({TRIALS.AGENCY.aiImagesPerMonth} imagens, {TRIALS.AGENCY.aiVideosPerMonth} vídeos e {TRIALS.AGENCY.aiAnalysesPerMonth} análises no teste: a IA fica reduzida por ser teste).
              Sem cartão. Só dá para ativar uma vez.
            </p>
          </div>
          <form action={startAgencyTrialAction}>
            <button className="cta rounded-xl bg-brand px-5 py-3 font-bold text-white hover:bg-brand-dark">Ativar {TRIAL_DAYS.AGENCY} dias grátis</button>
          </form>
        </div>
      )}

      {workspace.plan === "FREE" && (
        <div className="mt-4 rounded-2xl bg-brand-soft p-4 text-sm">
          <p className="font-bold">Você está no plano {FREE_LIMITS.label}, sem prazo e sem cobrança.</p>
          <p className="mt-1 text-black/65">Se a sua conta tem mais redes ou agendamentos que o limite, o que passa fica guardado, mas não é publicado. Depois de assinar, reenvie os retidos em Publicações, com Tentar de novo.</p>
        </div>
      )}

      {workspace.plan === "INACTIVE" && (
        <div className="mt-4 rounded-2xl bg-red-50 p-4 text-sm">
          <p className="font-bold text-red-800">Sua conta está sem plano.</p>
          <p className="mt-1 text-black/65">Nada foi apagado: empresas, contas e publicações continuam guardadas. Assine para voltar a criar e publicar. As publicações retidas podem ser enviadas de novo em Publicações, com Tentar de novo.</p>
        </div>
      )}

      {isPaid && (
        <div className="mt-4 rounded-2xl border border-black/10 bg-white p-4 text-sm">
          <p className="font-bold">Seu plano: {TIERS[workspace.tier].label}{active && sub ? ` ${CYCLE_LABEL[sub.cycle]}` : ""}.</p>
          <p className="mt-1 text-black/65">
            {active && sub?.currentPeriodEnd ? `Próxima cobrança em ${fmt(sub.currentPeriodEnd)}.`
              : pixUntil ? `Pago por Pix até ${fmt(pixUntil)}. Avisamos por e-mail 3 dias antes de vencer.`
              : ending ? `A assinatura foi cancelada; o plano continua até ${fmt(ending)}.` : ""}
            {" "}Ao trocar de plano, os dias que sobram são convertidos para o novo plano pelo preço: você não perde nada.
          </p>
        </div>
      )}

      <CycleSwitch defaultYearly={active && sub?.cycle === "YEARLY"}>
        <div className={`mt-6 grid items-stretch gap-6 md:grid-cols-2 ${TIER_ORDER.length > 2 ? "lg:grid-cols-3" : ""}`}>
          {TIER_ORDER.map((t) => (
            <PlanCard key={t} plan={TIERS[t]} highlight={t === "PRO_AI"} badge={(isPaid ? workspace.tier === t : current === t) ? "SEU PLANO" : t === "PRO_AI" ? "MAIS COMPLETO" : undefined}>
              {actions(t)}
            </PlanCard>
          ))}
        </div>
      </CycleSwitch>
      {!isPaid && <div className="mt-8"><FreePlanStrip badge={workspace.plan === "FREE" ? "SEU PLANO" : undefined} /></div>}
    </div>
  );
}
