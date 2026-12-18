import { AuthForm } from "@/components/AuthForm";
import { formatBRL, PLANS } from "@/lib/plans";
import { findPromo, promoPrice } from "@/lib/promo";

export const metadata = { title: "Criar conta" };

export default async function Page({ searchParams }: PageProps<"/cadastrar">) {
  const { oferta } = await searchParams;
  // Vindo da página de oferta: depois do cadastro, a oferta é ligada à conta e abre o checkout.
  const promo = findPromo(typeof oferta === "string" ? oferta : null);
  return (
    <>
      {promo && (
        <div className="mb-5 rounded-2xl bg-[#FFF3EB] p-4 text-sm text-[#7A2E0B]">
          <p className="font-extrabold">Oferta ativada: {promo.percentOff}% OFF</p>
          <p className="mt-1">
            Teste grátis e, ao assinar, os {promo.months} primeiros meses do {PLANS.PRO.label} saem por{" "}
            <strong>{formatBRL(promoPrice(promo))}</strong> em vez de {formatBRL(PLANS.PRO.priceBRL)}.
          </p>
        </div>
      )}
      <AuthForm mode="cadastrar" next={promo ? `/app/oferta/${promo.code.toLowerCase()}` : "/app"} />
    </>
  );
}
