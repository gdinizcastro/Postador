import { env } from "@/lib/env";
import { AuthForm } from "@/components/AuthForm";
import { formatBRL, TIERS } from "@/lib/plans";
import { findPromo, promoPrice } from "@/lib/promo";
import { findInvitation } from "@/lib/team";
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
  // Lido a cada pedido (o .env do servidor, não o do build).
  const googleLogin = Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
  const { oferta, plano, convite } = await searchParams;
  // ?convite=<token> (e-mail de convite da equipe): volta para aceitar o convite, com o e-mail já preenchido.
  const invite = typeof convite === "string" ? await findInvitation(convite) : null;
  const promo = findPromo(typeof oferta === "string" ? oferta : null);
  const next = invite ? `/convite/${convite}` : promo ? `/app/oferta/${promo.code.toLowerCase()}` : plano === "pro-ia" || plano === "agencia" ? `/app/plano?testar=${plano}` : "/app";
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
      {!invite && !promo && plano === "pro-ia" && (
        <p className="mb-5 rounded-2xl bg-brand-soft p-4 text-sm">Crie sua conta e, na próxima tela, ative os <strong>{TRIAL_DAYS.PRO_AI} dias grátis do {TIERS.PRO_AI.label}</strong>. Sem cartão.</p>
      )}
      {invite && (
        <p className="mb-5 rounded-2xl bg-brand-soft p-4 text-sm">Crie sua conta com <strong>{invite.email}</strong> para entrar na equipe <strong>{invite.workspace.name}</strong>.</p>
      )}
      <AuthForm mode="cadastrar" next={next} defaultEmail={invite?.email} google={googleLogin} />
    </>
  );
}
