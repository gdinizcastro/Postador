import { IconBuilding, IconCalendar, IconNote, IconPlane, IconPlug, IconSparkle } from "@/components/site/icons";

// Páginas de funcionalidades do site (menu "Funcionalidades", rodapé, índice e sitemap leem daqui).
// A página Equipe entra junto com o plano Agência (decisão do Gustavo, 18/12/2026).
export type FeatureSlug = "publicar" | "calendario" | "post-its" | "mcp" | "inteligencia-artificial" | "empresas";

export const FEATURES: { slug: FeatureSlug; label: string; short: string; Icon: typeof IconPlane; color: string; bg: string }[] = [
  { slug: "publicar", label: "Publique", short: "Um envio só para todas as redes, no formato certo.", Icon: IconPlane, color: "#0A6CF0", bg: "#EEF5FF" },
  { slug: "calendario", label: "Calendário", short: "Veja o mês inteiro e arraste para reagendar.", Icon: IconCalendar, color: "#E8590C", bg: "#FFF3EB" },
  { slug: "post-its", label: "Post-its", short: "Um mural de ideias de posts para cada empresa.", Icon: IconNote, color: "#C99A00", bg: "#FFF8D6" },
  { slug: "inteligencia-artificial", label: "Funções de IA", short: "Legendas, hashtags, imagens, vídeos e análises.", Icon: IconSparkle, color: "#7A5AF8", bg: "#F4F1FF" },
  { slug: "mcp", label: "MCP", short: "Agende posts conversando com o ChatGPT ou o Claude.", Icon: IconPlug, color: "#1F2328", bg: "#F1F2F4" },
  { slug: "empresas", label: "Empresas", short: "Várias marcas separadas no mesmo painel.", Icon: IconBuilding, color: "#14915A", bg: "#ECF9F2" },
];

export const featureHref = (slug: FeatureSlug) => `/funcionalidades/${slug}`;
