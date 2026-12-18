import { AuthForm } from "@/components/AuthForm";
import { formatBRL, TIERS } from "@/lib/plans";
import { findPromo, promoPrice } from "@/lib/promo";

export const metadata = { title: "Criar conta" };

// ?oferta=pro50 (página de anúncios): depois do cadastro, a oferta é ligada à conta e abre o checkout.
// ?plano=pro-ia (página de preços): depois do cadastro, abre a tela para ligar o teste do Pro + IA.
export default async function Page({ searchParams }: PageProps<"/cadastrar">) {
  const { oferta, plano } = await searchParams;
  const promo = findPromo(typeof oferta === "string" ? oferta : null);
  const next = promo ? `/app/oferta/${promo.code.toLowerCase()}` : plano === "pro-ia" ? "/app/plano?testar=pro-ia" : "/app";
  return (
    <>
      {promo && (
        <div className="mb-5 rounded-2xl bg-[#FFF3EB] p-4 text-sm text-[#7A2E0B]">
          <p className="font-extrabold">Oferta ativada: {promo.percentOff}% OFF</p>
          <p className="mt-1">
            Teste grátis e, ao assinar, os {promo.months} primeiros meses do {TIERS.PRO.label} saem por{" "}
            <strong>{formatBRL(promoPrice(promo))}</strong> em vez de {formatBRL(TIERS.PRO.priceBRL)}.
          </p>
        </div>
      )}
      <AuthForm mode="cadastrar" next={next} />
    </>
  );
}
