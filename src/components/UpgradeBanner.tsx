import Link from "next/link";
import { PLANS, formatBRL } from "@/lib/plans";

// Banner próprio de upgrade do plano Grátis (sem anúncios de terceiros).
export function UpgradeBanner() {
  const pro = PLANS.PRO;
  return (
    <div className="border-b border-brand/20 bg-brand/5">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-2.5 text-sm">
        <p className="text-black/80">
          <strong>Você está no plano Grátis.</strong> Com o Pro você tem agendamentos ilimitados, até {pro.maxCompanies} empresas e{" "}
          {pro.aiCaptionsPerMonth} legendas com IA por mês, por {formatBRL(pro.priceBRL)}/mês.
        </p>
        <Link href="/app/plano" className="rounded-full bg-brand px-4 py-1.5 font-medium text-white hover:bg-brand-dark">
          Assinar o Pro
        </Link>
      </div>
    </div>
  );
}
