import { env } from "@/lib/env";
import { AuthForm } from "@/components/AuthForm";
import { formatBRL, TIERS } from "@/lib/plans";
import { findPromo, promoPriceText } from "@/lib/promo";
import { findInvitation } from "@/lib/team";
import { pageMetadata } from "@/lib/seo";
import { TRIAL_DAYS } from "@/lib/plans";

export const metadata = pageMetadata({
  title: "Criar conta",
  description: `Crie sua conta no Postador.site e teste grátis por ${TRIAL_DAYS.PRO} dias, sem cartão. Agende posts no Instagram, Facebook, TikTok, YouTube e mais.`,
  path: "/cadastrar",
});

// ?oferta=pro50 (página de anúncios): depois do cadastro, a oferta é ligada à conta e abre o checkout.
// ?oferta=ia20 (landing page do Pro + IA): guarda o cupom e abre a tela para ligar o teste do plano.
// ?afiliado=1 (página do programa de afiliados): depois do cadastro, abre a tela para pegar o link.
// ?plano=pro-ia|agencia (página de preços): depois do cadastro, abre a tela para ligar o teste do plano.
export default async function Page({ searchParams }: PageProps<"/cadastrar">) {
  // Lido a cada pedido (o .env do servidor, não o do build).
  const googleLogin = Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
  const { oferta, plano, convite, afiliado } = await searchParams;
  // ?convite=<token> (e-mail de convite da equipe): volta para aceitar o convite, com o e-mail já preenchido.
  const invite = typeof convite === "string" ? await findInvitation(convite) : null;
  const promo = findPromo(typeof oferta === "string" ? oferta : null);
  const next = invite ? `/convite/${convite}` : promo ? `/app/oferta/${promo.code.toLowerCase()}` : plano === "pro-ia" || plano === "agencia" ? `/app/plano?testar=${plano}` : afiliado === "1" ? "/app/afiliados" : "/app";
  return (
    <>
      {promo && (
        <div className="mb-5 rounded-2xl bg-[#FFF3EB] p-4 text-sm text-[#7A2E0B]">
          <p className="font-extrabold">Cupom {promo.code} aplicado: {promo.percentOff}% OFF</p>
          <p className="mt-1">
            {promo.tier === "PRO_AI" ? `Crie a conta e ative os ${TRIAL_DAYS.PRO_AI} dias grátis na próxima tela. Ao` : "Teste grátis e, ao"} assinar o {TIERS[promo.tier].label} mensal, você paga{" "}
            <strong>{promoPriceText(promo)}</strong>, em vez de {formatBRL(TIERS[promo.tier].priceBRL)}.
          </p>
        </div>
      )}
      {!invite && !promo && plano === "pro-ia" && (
        <p className="mb-5 rounded-2xl bg-brand-soft p-4 text-sm">Crie sua conta e, na próxima tela, ative os <strong>{TRIAL_DAYS.PRO_AI} dias grátis do {TIERS.PRO_AI.label}</strong>. Sem cartão.</p>
      )}
      {invite && (
        <p className="mb-5 rounded-2xl bg-brand-soft p-4 text-sm">Crie sua conta com <strong>{invite.email}</strong> para entrar na equipe <strong>{invite.workspace.name}</strong>.</p>
      )}
      {!invite && !promo && afiliado === "1" && (
        <p className="mb-5 rounded-2xl bg-brand-soft p-4 text-sm">Crie sua conta e, na próxima tela, pegue seu <strong>link de afiliado</strong>. Não precisa assinar.</p>
      )}
      <AuthForm mode="cadastrar" next={next} defaultEmail={invite?.email} google={googleLogin} />
    </>
  );
}
