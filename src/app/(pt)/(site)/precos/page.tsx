import { Faq } from "@/components/site/Faq";
import { PlansSection } from "@/components/site/PlansSection";
import { XCreditsPricing } from "@/components/site/XCreditsPricing";
import { JsonLd } from "@/components/site/JsonLd";
import { breadcrumbLd, siteGraph } from "@/lib/structured-data";
import { pageMetadata } from "@/lib/seo";
import { TRIAL_DAYS } from "@/lib/plans";

export const metadata = pageMetadata({
  title: "Planos e preços do agendador de posts",
  description: `Planos do Postador.site para agendar posts em todas as redes. Teste grátis por ${TRIAL_DAYS.PRO} dias, sem cartão, e plano Grátis sem prazo. Pague por mês ou por ano, no cartão ou Pix.`,
  path: "/precos",
});

export default function Precos() {
  return (
    <>
      <JsonLd data={siteGraph()} />
      <JsonLd data={breadcrumbLd([{ name: "Planos", path: "/precos" }])} />
      <PlansSection title="Planos simples, sem fidelidade" as="h1" />
      <XCreditsPricing />
      <Faq />
    </>
  );
}
