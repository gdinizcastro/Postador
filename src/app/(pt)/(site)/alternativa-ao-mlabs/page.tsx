import Link from "next/link";
import { GuideList, GuidePage, GuideSection } from "@/components/site/GuidePage";
import { X_ENABLED } from "@/lib/features";
import { AGENCY_ENABLED, formatBRL, FREE_LIMITS, priceOf, TIERS, TRIAL_DAYS, yearlyMonthlyEquivalent } from "@/lib/plans";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Alternativa ao mLabs com plano grátis",
  description: "Compare o mLabs e o Postador.site: preços, redes, plano grátis, equipe e aprovação, lado a lado e com as fontes. Veja quando cada um vale mais a pena.",
  path: "/alternativa-ao-mlabs",
});

// Dados da mLabs conferidos nas páginas públicas dela (links abaixo). Ao mudar qualquer valor, confira de novo e troque a data.
const CHECKED_AT = "27/12/2026";
const SOURCES = [
  { label: "Planos da mLabs", url: "https://mlabs.com.br/planos" },
  { label: "Integrações da mLabs", url: "https://mlabs.com.br/integracoes" },
  { label: "Como funciona a assinatura da mLabs", url: "https://ajuda.mlabs.com.br/pt-BR/articles/5120283-como-funcionam-os-planos-da-mlabs" },
];
const MLABS = { monthly: 49.9, yearlyPerMonth: 29.9, trialDays: 7, freeXPosts: 10 };

const { PRO } = TIERS;
// Quanto sai cada empresa no plano anual, usando todas as que o Pro inclui.
const PER_COMPANY = formatBRL(yearlyMonthlyEquivalent("PRO") / PRO.maxCompanies);
const agency = AGENCY_ENABLED ? `No plano ${TIERS.AGENCY.label}` : "Em breve";
const ROWS: [string, string, string][] = [
  ["Preço no plano mensal", `${formatBRL(MLABS.monthly)} por mês, por marca`, `${formatBRL(PRO.priceBRL)} por mês, com até ${PRO.maxCompanies} empresas (${PRO.label})`],
  ["Preço no plano anual", `Equivale a ${formatBRL(MLABS.yearlyPerMonth)} por mês, por marca`, `${formatBRL(priceOf("PRO", "YEARLY"))} por ano, equivale a ${formatBRL(yearlyMonthlyEquivalent("PRO"))} por mês, com até ${PRO.maxCompanies} empresas`],
  ["Plano grátis sem prazo", "Não consta na página de planos", `Sim: ${FREE_LIMITS.maxSocialAccounts} contas e ${FREE_LIMITS.maxScheduledAtOnce} agendamentos ao mesmo tempo`],
  ["Teste grátis", `${MLABS.trialDays} dias, sem cartão`, `${TRIAL_DAYS.PRO} dias no ${PRO.label}, sem cartão`],
  ["Instagram, Facebook, TikTok, YouTube, Pinterest e Threads", "Sim", "Sim"],
  ["Bluesky", "Não consta na página de integrações", "Sim"],
  ["LinkedIn e Google Meu Negócio", "Sim", "Não"],
  ...(X_ENABLED ? [["X (Twitter)", `${MLABS.freeXPosts} posts grátis por mês e depois créditos`, "Créditos comprados à parte"] as [string, string, string]] : []),
  ["Mais pessoas na mesma conta", "Usuários ilimitados", `${agency}, até ${TIERS.AGENCY.maxTeamMembers} pessoas`],
  ["Aprovação do cliente", "Sim", agency],
];

export default function MlabsAlternative() {
  return (
    <GuidePage
      path="/alternativa-ao-mlabs"
      eyebrow="Comparativo"
      title={<>Alternativa ao mLabs <span className="text-brand-light">com plano grátis e Bluesky.</span></>}
      lead={`O Postador.site é um agendador de posts brasileiro. O plano ${PRO.label} custa ${formatBRL(PRO.priceBRL)} por mês e já inclui até ${PRO.maxCompanies} empresas. Veja a comparação com o mLabs e escolha o que combina com você.`}
      faq={[
        { q: "O Postador.site é mais barato que o mLabs?", a: `No custo-benefício, sim, para quem cuida de mais de uma marca. O mLabs dá um desconto maior para quem paga o ano adiantado: equivale a ${formatBRL(MLABS.yearlyPerMonth)} por mês, mas por marca. O ${PRO.label} anual equivale a ${formatBRL(yearlyMonthlyEquivalent("PRO"))} por mês com até ${PRO.maxCompanies} empresas, ou ${PER_COMPANY} por empresa usando as ${PRO.maxCompanies}. No plano mensal, os dois custam ${formatBRL(MLABS.monthly)}, só que no mLabs esse valor é por marca. Valores conferidos em ${CHECKED_AT}.` },
        { q: "Dá para trazer os meus agendamentos do mLabs?", a: "Não há importação automática. Conecte as suas redes no Postador.site e crie os próximos agendamentos aqui. Os que já estão no mLabs continuam lá até você cancelar ou eles saírem." },
        { q: "Posso usar os dois ao mesmo tempo para comparar?", a: "Pode. As redes permitem mais de um aplicativo conectado. Só não agende o mesmo post nos dois, para ele não sair repetido." },
        { q: "O Postador.site publica no LinkedIn?", a: "Não. Se o LinkedIn ou o Google Meu Negócio são importantes para você, o mLabs atende essas redes e o Postador.site não." },
      ]}
      closing={`Compare na prática: ${TRIAL_DAYS.PRO} dias grátis.`}
    >
      <GuideSection title="mLabs e Postador.site lado a lado">
        <div className="overflow-x-auto rounded-2xl border border-black/10">
          <table className="w-full min-w-[640px] text-left text-base">
            <thead className="bg-paper text-sm text-black/60">
              <tr><th scope="col" className="px-5 py-3 font-semibold">Recurso</th><th scope="col" className="px-5 py-3 font-semibold">mLabs</th><th scope="col" className="px-5 py-3 font-semibold">Postador.site</th></tr>
            </thead>
            <tbody>
              {ROWS.map(([what, mlabs, us]) => (
                <tr key={what} className="border-t border-black/5 align-top">
                  <th scope="row" className="px-5 py-4 font-bold text-ink">{what}</th><td className="px-5 py-4">{mlabs}</td><td className="px-5 py-4">{us}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-sm text-black/60">
          Informações da mLabs conferidas em {CHECKED_AT} nas páginas públicas dela:{" "}
          {SOURCES.map((s, i) => <span key={s.url}>{i > 0 && ", "}<a href={s.url} target="_blank" rel="noopener noreferrer nofollow">{s.label}</a></span>)}.
          Preços e recursos podem mudar: confirme antes de contratar. mLabs é marca da sua respectiva dona, sem vínculo com o Postador.site.
        </p>
      </GuideSection>
      <GuideSection title="Quando o Postador.site vale mais a pena" tone="gray">
        <GuideList items={[
          `Você cuida de mais de uma marca: o ${PRO.label} cobra um valor só e inclui até ${PRO.maxCompanies} empresas. No plano anual, isso dá ${PER_COMPANY} por mês para cada uma, usando as ${PRO.maxCompanies}.`,
          `Você está começando e quer usar de graça, sem prazo, dentro dos limites do plano ${FREE_LIMITS.label}.`,
          <>Você publica no Bluesky. <Link href="/agendar-posts-no-bluesky">Veja como agendar</Link>.</>,
          <>Você quer <Link href="/funcionalidades/mcp">agendar conversando com o ChatGPT ou o Claude</Link>, no {TIERS.PRO_AI.label}, ou ligar o seu sistema pela <Link href="/funcionalidades/api">API</Link>, que está em todos os planos.</>,
        ]} />
      </GuideSection>
      <GuideSection title="Quando o mLabs vale mais a pena">
        <GuideList items={[
          "Você precisa publicar no LinkedIn ou no Google Meu Negócio.",
          "Você tem uma marca só e quer o maior desconto para pagar o ano adiantado.",
          "Várias pessoas da equipe usam a conta, e você quer usuários ilimitados sem mudar de plano.",
          "Você quer relatórios de anúncios (Meta Ads, Google Ads) no mesmo lugar dos posts.",
        ]} />
      </GuideSection>
    </GuidePage>
  );
}
