import { IconBolt, IconBuilding, IconCalendar, IconChart, IconChat, IconImage, IconLink, IconNote, IconPlane, IconPlug, IconSparkle, IconUsers, IconWindows } from "@/components/site/icons";
import { API_LAUNCHED } from "@/lib/api/shared";
import { COMMENTS_LAUNCHED } from "@/lib/comments/shared";
import { AGENCY_ENABLED } from "@/lib/plans";

// Páginas de funcionalidades do site (menu "Funcionalidades", rodapé, índice e sitemap leem daqui).
// A página Equipe só aparece junto com o plano Agência (decisão do Gustavo, 18/12/2026): AGENCY_ENABLED.
export type FeatureSlug = "publicar" | "conexao" | "calendario" | "insights" | "comentarios" | "post-its" | "mcp" | "api" | "canva" | "inteligencia-artificial" | "empresas" | "equipe" | "windows";

type Feature = { slug: FeatureSlug; label: string; short: string; Icon: typeof IconPlane; color: string; bg: string; soon?: boolean /* mostra "Em breve" */ };

const ALL: Feature[] = [
  { slug: "publicar", label: "Publique", short: "Um envio só para todas as redes, no formato certo.", Icon: IconPlane, color: "#0A6CF0", bg: "#EEF5FF" },
  { slug: "conexao", label: "Conexão", short: "Conecte suas redes uma vez, com segurança.", Icon: IconLink, color: "#3B5BDB", bg: "#EEF2FF" },
  { slug: "calendario", label: "Calendário", short: "Veja o mês inteiro e arraste para reagendar.", Icon: IconCalendar, color: "#E8590C", bg: "#FFF3EB" },
  { slug: "insights", label: "Insights", short: "Seguidores, curtidas e o melhor horário para postar.", Icon: IconChart, color: "#0E8C9A", bg: "#E9F8FA" },
  { slug: "comentarios", label: "Comentários", short: "Primeiro comentário automático e respostas num lugar só.", Icon: IconChat, color: "#9C36B5", bg: "#F9EFFC", soon: !COMMENTS_LAUNCHED },
  { slug: "post-its", label: "Post-its", short: "Um mural de ideias de posts para cada empresa.", Icon: IconNote, color: "#C99A00", bg: "#FFF8D6" },
  { slug: "inteligencia-artificial", label: "Funções de IA", short: "Legendas, hashtags, imagens, vídeos e análises.", Icon: IconSparkle, color: "#7A5AF8", bg: "#F4F1FF" },
  { slug: "canva", label: "Canva", short: "Edite a arte no Canva e ela volta pronta para o post.", Icon: IconImage, color: "#0A8F98", bg: "#E6F8F9" },
  { slug: "mcp", label: "MCP", short: "Agende posts conversando com o ChatGPT ou o Claude.", Icon: IconPlug, color: "#1F2328", bg: "#F1F2F4" },
  { slug: "api", label: "API", short: "Ligue sua loja, site ou sistema e publique sozinho.", Icon: IconBolt, color: "#C2255C", bg: "#FFF0F5", soon: !API_LAUNCHED },
  { slug: "empresas", label: "Empresas", short: "Várias marcas separadas no mesmo painel.", Icon: IconBuilding, color: "#14915A", bg: "#ECF9F2" },
  { slug: "windows", label: "App para Windows", short: "Instale o Postador.site no computador e abra com um clique.", Icon: IconWindows, color: "#0078D4", bg: "#E8F3FC" },
  { slug: "equipe", label: "Equipe e aprovação", short: "Sua equipe com permissões e o cliente aprovando os posts.", Icon: IconUsers, color: "#D6246E", bg: "#FFEEF4" },
];

export const FEATURES: Feature[] = ALL.filter((f) => f.slug !== "equipe" || AGENCY_ENABLED);

export const featureHref = (slug: FeatureSlug) => `/funcionalidades/${slug}`;
