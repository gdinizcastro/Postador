import type { MetadataRoute } from "next";

const SITE = "https://postador.site";

// Libera o site público e esconde as áreas logadas, o admin e a API.
// A /oferta não é bloqueada aqui: o Google precisa ler a página para ver o "noindex" dela.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/app/", "/admin", "/api/", "/mcp", "/autorizar", "/esqueci-senha", "/redefinir-senha"],
      },
    ],
    sitemap: `${SITE}/sitemap.xml`,
    host: SITE,
  };
}
