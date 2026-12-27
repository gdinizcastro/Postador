import { BRAND_LINKS } from "./brand-links";
import { LEGAL } from "./legal";
import { FREE_LIMITS, priceOf, TIER_ORDER, TIERS } from "./plans";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "./seo";

// Dados estruturados do site (schema.org). Só entra o que é verdade e aparece nas páginas: não colocar
// nota nem avaliações (aggregateRating/review) sem avaliações reais, porque o Google pune isso.
const ORG_ID = `${SITE_URL}/#empresa`;
const SITE_ID = `${SITE_URL}/#site`;
const abs = (path: string) => (path === "/" ? SITE_URL : `${SITE_URL}${path}`);

export const organizationLd = () => ({
  "@type": "Organization",
  "@id": ORG_ID,
  name: SITE_NAME,
  taxID: LEGAL.cnpj,
  url: SITE_URL,
  logo: `${SITE_URL}/postador-icone.png`,
  email: LEGAL.contactEmail,
  contactPoint: { "@type": "ContactPoint", contactType: "customer support", email: LEGAL.contactEmail, url: abs("/suporte"), availableLanguage: ["pt-BR", "en"] },
  ...(BRAND_LINKS.length ? { sameAs: BRAND_LINKS.map((l) => l.url) } : {}),
});

export const softwareLd = () => ({
  "@type": "SoftwareApplication",
  "@id": `${SITE_URL}/#app`,
  name: SITE_NAME,
  description: SITE_DESCRIPTION,
  url: SITE_URL,
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web, Windows",
  inLanguage: "pt-BR",
  publisher: { "@id": ORG_ID },
  offers: [
    { "@type": "Offer", name: FREE_LIMITS.label, price: "0", priceCurrency: "BRL", url: abs("/precos") },
    ...TIER_ORDER.map((t) => {
      const price = priceOf(t, "MONTHLY").toFixed(2);
      return {
        "@type": "Offer", name: TIERS[t].label, price, priceCurrency: "BRL", url: abs("/precos"),
        priceSpecification: { "@type": "UnitPriceSpecification", price, priceCurrency: "BRL", unitCode: "MON", billingDuration: 1 },
      };
    }),
  ],
});

// Home e /precos: empresa, site e o programa com os preços.
export const siteGraph = () => ({
  "@context": "https://schema.org",
  "@graph": [
    organizationLd(),
    { "@type": "WebSite", "@id": SITE_ID, name: SITE_NAME, url: SITE_URL, inLanguage: "pt-BR", publisher: { "@id": ORG_ID } },
    softwareLd(),
  ],
});

// Navegação ("Início > Funcionalidades > Calendário").
export const breadcrumbLd = (items: { name: string; path: string }[]) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [{ name: "Início", path: "/" }, ...items].map((i, n) => ({ "@type": "ListItem", position: n + 1, name: i.name, item: abs(i.path) })),
});
