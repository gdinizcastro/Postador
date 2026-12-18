import { AuthForm } from "@/components/AuthForm";
import { formatBRL, TIERS } from "@/lib/plans";
import { findPromo, promoPrice } from "@/lib/promo";
import { pageMetadata } from "@/lib/seo";
import { TRIAL_DAYS } from "@/lib/plans";

export const metadata = pageMetadata({
  title: "Criar conta",
  description: `Crie sua conta no Postador.site e teste grátis por ${TRIAL_DAYS.PRO} dias, sem cartão. Agende posts no Instagram, Facebook, TikTok, YouTube e mais.`,
  path: "/cadastrar",
});

// ?oferta=pro50 (página de anúncios): depois do cadastro, a oferta é ligada à conta e abre o checkout.
// ?plano=pro-ia|agencia (página de preços): depois do cadastro, abre a tela para ligar o teste do plano.
export default async function Page({ searchParams }: PageProps<"/cadastrar">) {
  const { oferta, plano } = await searchParams;
  const promo = findPromo(typeof oferta === "string" ? oferta : null);
  const next = promo ? `/app/oferta/${promo.code.toLowerCase()}` : plano === "pro-ia" || plano === "agencia" ? `/app/plano?testar=${plano}` : "/app";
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
