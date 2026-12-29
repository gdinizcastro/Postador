import type { MetadataRoute } from "next";
import { X_ENABLED } from "@/lib/features";
import { GUIDES } from "@/components/site/guides";
import { FEATURES, featureHref } from "@/components/site/features/catalog";

// Endereço oficial do site (fixo: o sitemap precisa sempre apontar para o domínio público).
const SITE = "https://postador.site";

// Só páginas públicas. A /oferta fica de fora de propósito (é noindex, página do Google Ads).
export default function sitemap(): MetadataRoute.Sitemap {
  const pages: { path: string; priority: number; changeFrequency: "weekly" | "monthly" | "yearly" }[] = [
    { path: "/", priority: 1, changeFrequency: "weekly" },
    { path: "/en", priority: 0.7, changeFrequency: "monthly" },
    { path: "/precos", priority: 0.9, changeFrequency: "monthly" },
    ...(X_ENABLED ? [{ path: "/entenda-cobranca-x", priority: 0.5, changeFrequency: "monthly" as const }] : []),
    ...GUIDES.map((g) => ({ path: g.path, priority: 0.8, changeFrequency: "monthly" as const })),
    { path: "/afiliados", priority: 0.6, changeFrequency: "monthly" },
    { path: "/afiliados/regulamento", priority: 0.2, changeFrequency: "yearly" },
    { path: "/sobre", priority: 0.4, changeFrequency: "yearly" },
    { path: "/pro-ia", priority: 0.8, changeFrequency: "monthly" },
    { path: "/funcionalidades", priority: 0.8, changeFrequency: "monthly" },
    ...FEATURES.map((f) => ({ path: featureHref(f.slug), priority: 0.8, changeFrequency: "monthly" as const })),
    { path: "/cadastrar", priority: 0.8, changeFrequency: "monthly" },
    { path: "/entrar", priority: 0.5, changeFrequency: "yearly" },
    { path: "/termos", priority: 0.3, changeFrequency: "yearly" },
    { path: "/privacidade", priority: 0.3, changeFrequency: "yearly" },
    { path: "/exclusao-de-dados", priority: 0.2, changeFrequency: "yearly" },
    { path: "/suporte", priority: 0.3, changeFrequency: "yearly" },
    { path: "/documentacao", priority: 0.5, changeFrequency: "monthly" },
  ];
  return pages.map((p) => ({
    url: `${SITE}${p.path === "/" ? "" : p.path}`,
    changeFrequency: p.changeFrequency,
    priority: p.priority,
  }));
}
