import Link from "next/link";
import { PlanCard } from "@/components/PlanCard";
import { PLANS } from "@/lib/plans";

export const metadata = { title: "Preços" };

export default function Precos() {
  return (
    <div className="mx-auto max-w-4xl px-6 py-16">
      <h1 className="text-4xl font-bold">Planos simples</h1>
      <p className="mt-3 text-black/70">Comece grátis. Assine o Pro quando precisar de mais. Cancele quando quiser.</p>
      <div className="mt-10 grid gap-6 md:grid-cols-2">
        <PlanCard plan={PLANS.FREE}>
          <Link href="/cadastrar" className="mt-auto rounded-full border border-black/15 px-5 py-2.5 text-center font-medium">Começar grátis</Link>
        </PlanCard>
        <PlanCard plan={PLANS.PRO} highlight>
          <Link href="/cadastrar?plano=pro" className="mt-auto rounded-full bg-brand px-5 py-2.5 text-center font-medium text-white">Assinar o Pro</Link>
        </PlanCard>
      </div>
      <p className="mt-6 text-sm text-black/50">Pagamento mensal pelo Mercado Pago.</p>
    </div>
  );
}
