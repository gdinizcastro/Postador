import Link from "next/link";
import { daysLeft } from "@/lib/billing";
import { PLANS, formatBRL } from "@/lib/plans";
import type { Plan } from "@/generated/prisma/enums";

const fmt = (d: Date) => d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });

// Faixa no topo do painel: dias que faltam do teste grátis, ou aviso de conta sem plano.
// (Banner próprio do Postador, sem anúncios de terceiros.)
export function UpgradeBanner({ plan, trialEndsAt }: { plan: Plan; trialEndsAt: Date | null }) {
  const pro = PLANS.PRO;
  if (plan === "PRO") return null;
  const inactive = plan === "INACTIVE";
  const left = daysLeft(trialEndsAt);
  return (
    <div className={inactive ? "border-b border-red-200 bg-red-50" : "border-b border-brand/20 bg-brand-soft"}>
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-2.5 text-sm md:px-9">
        {inactive ? (
          <p className="text-black/80">
            <strong className="text-red-800">Sua conta está sem plano.</strong> Nada foi apagado, mas as publicações agendadas
            ficam retidas e não dá para criar novas. Assine o {pro.label} por {formatBRL(pro.priceBRL)}/mês para voltar a publicar.
          </p>
        ) : (
          <p className="text-black/80">
            <strong>Teste grátis do {pro.label}: {left === 1 ? "falta 1 dia" : `faltam ${left} dias`}</strong>
            {trialEndsAt ? ` (até ${fmt(trialEndsAt)})` : ""}. Sem cartão e sem cobrança automática. Assine quando quiser: a
            primeira cobrança só acontece quando o teste acabar.
          </p>
        )}
        <Link href="/app/plano" className="cta rounded-xl bg-brand px-4 py-2 font-bold text-white hover:bg-brand-dark">
          Assinar o {pro.label}
        </Link>
      </div>
    </div>
  );
}
