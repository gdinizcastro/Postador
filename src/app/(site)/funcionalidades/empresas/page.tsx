import type { Metadata } from "next";
import { FeaturePage } from "@/components/site/features/FeaturePage";
import { CompaniesHero, LimitsVisual, SeparateVisual, SwitchVisual } from "@/components/site/features/visuals/empresas";
import { TIER_ORDER, TIERS } from "@/lib/plans";

export const metadata: Metadata = {
  title: "Gerencie várias empresas e marcas",
  description: "Cuide das redes sociais de várias empresas no mesmo painel: cada marca com as próprias contas, calendário e mural de ideias, sem trocar de login.",
  alternates: { canonical: "/funcionalidades/empresas" },
};

export default function EmpresasPage() {
  const plans = TIER_ORDER.map((t) => ({ label: TIERS[t].label, companies: TIERS[t].maxCompanies }));
  return (
    <FeaturePage
      slug="empresas"
      eyebrow="Várias marcas"
      title={<>Todas as suas marcas <span className="text-brand-light">no mesmo painel.</span></>}
      lead="Cuida de mais de uma empresa? Separe as redes, os posts e as ideias de cada uma e troque entre elas com um clique, sem sair e entrar de novo."
      hero={<CompaniesHero />}
      blocks={[
        {
          kicker: "Tudo separado",
          title: "Cada empresa com as próprias redes",
          text: "Conecte as contas de cada marca na empresa certa. Na hora de publicar, só aparecem as redes daquela empresa, então não tem como postar no lugar errado.",
          bullets: ["Contas de redes sociais ilimitadas", "Posts, calendário e mural de ideias por empresa"],
          visual: <SeparateVisual />,
        },
        {
          kicker: "Troca rápida",
          title: "Mude de empresa em um clique",
          text: "O seletor no topo do painel troca a empresa de todas as telas ao mesmo tempo: publicações, calendário, mural e insights.",
          visual: <SwitchVisual />,
        },
        {
          kicker: "Planos",
          title: "Do pequeno negócio a quem cuida de várias marcas",
          text: "Escolha o plano pela quantidade de empresas. Dá para mudar de plano quando precisar.",
          visual: <LimitsVisual plans={plans} />,
        },
      ]}
      steps={[
        { t: "Crie as empresas", d: "Dê um nome para cada marca que você cuida." },
        { t: "Conecte as redes de cada uma", d: "Entre com as contas de cada empresa, no lugar certo." },
        { t: "Publique sem misturar", d: "Escolha a empresa no topo e poste só nas redes dela." },
      ]}
      faq={[
        { q: "Quantas empresas posso ter?", a: plans.map((p) => `${p.label}: até ${p.companies} empresas`).join(". ") + "." },
        { q: "Posso conectar a mesma rede em duas empresas?", a: "Pode, mas o ideal é cada conta ficar na empresa a que pertence, para não confundir na hora de publicar." },
        { q: "E se eu precisar de mais empresas?", a: "Mude para um plano maior a qualquer momento. Os dias já pagos viram crédito no plano novo." },
      ]}
      closing="Coloque todas as suas marcas em ordem hoje."
    />
  );
}
