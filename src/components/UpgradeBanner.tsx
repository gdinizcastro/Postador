import Link from "next/link";
import { daysLeft } from "@/lib/billing";
import { FREE_LIMITS, TIERS, TRIAL_DAYS, formatBRL, tierOf } from "@/lib/plans";
import type { Plan } from "@/generated/prisma/enums";

const fmt = (d: Date) => d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
const faltam = (n: number) => (n === 1 ? "falta 1 dia" : `faltam ${n} dias`);

// Faixa no topo do painel: dias que faltam do teste grátis, plano Grátis, ou aviso de conta sem plano.
// (Banner próprio do Postador, sem anúncios de terceiros.)
type Props = { plan: Plan; trialEndsAt: Date | null; aiTrialEndsAt?: Date | null; agencyTrialEndsAt?: Date | null };
export function UpgradeBanner({ plan, trialEndsAt, aiTrialEndsAt, agencyTrialEndsAt }: Props) {
  const pro = TIERS.PRO;
  if (plan === "PRO") return null;
  const inactive = plan === "INACTIVE";
  const free = plan === "FREE";
  const tier = inactive || free ? null : tierOf({ plan, aiTrialEndsAt, agencyTrialEndsAt });
  const inAiTrial = tier === "PRO_AI";
  const until = tier === "AGENCY" ? agencyTrialEndsAt : inAiTrial ? aiTrialEndsAt : trialEndsAt;
  const left = daysLeft(until);
  return (
    // data-compra: escondido no app de celular (data-app-oculto também; data-cadastro e data-google só no iPhone) (regra de pagamentos da Play Store; ver mobile/).
    <div data-compra="" className={inactive ? "border-b border-red-200 bg-red-50" : "border-b border-brand/20 bg-brand-soft"}>
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-2.5 text-sm md:px-9">
        {inactive ? (
          <p className="text-black/80">
            <strong className="text-red-800">Sua conta está sem plano.</strong> Nada foi apagado, mas as publicações agendadas
            ficam retidas e não dá para criar novas. Assine a partir de {formatBRL(pro.priceBRL)}/mês para voltar a publicar.
          </p>
        ) : free ? (
          <p className="text-black/80">
            <strong>Você está no plano {FREE_LIMITS.label}</strong>: até {FREE_LIMITS.maxSocialAccounts} contas de redes e {FREE_LIMITS.maxScheduledAtOnce} agendamentos ao mesmo tempo.
            {" "}Sem limite no {pro.label}: {formatBRL(pro.priceBRL)}/mês.
          </p>
        ) : (
          <p className="text-black/80">
            <strong>Teste grátis do {TIERS[tier ?? "PRO"].label}: {faltam(left)}</strong>
            {until ? ` (até ${fmt(until)})` : ""}. Sem cartão e sem cobrança automática.
            {tier === "PRO" && !aiTrialEndsAt ? <> Quer testar também o estúdio de IA? <Link href="/app/plano" className="font-semibold text-brand underline">Ative {TRIAL_DAYS.PRO_AI} dias do {TIERS.PRO_AI.label}</Link>.</> : null}
          </p>
        )}
        <Link href="/app/plano" className="cta rounded-xl bg-brand px-4 py-2 font-bold text-white hover:bg-brand-dark">
          Ver planos
        </Link>
      </div>
    </div>
  );
}
