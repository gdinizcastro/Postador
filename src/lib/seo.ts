import type { Metadata } from "next";
import { networksText } from "@/lib/features";

// Endereço público oficial (fixo: título, canonical e Open Graph sempre apontam para o domínio).
export const SITE_URL = "https://postador.site";
export const SITE_NAME = "Postador.site";
// Imagem do cartão de compartilhamento (1200x630, logo oficial).
export const OG_IMAGE = { url: "/og-postador.png", width: 1200, height: 630, alt: "Postador.site" };
export const HOME_TITLE = "Postador.site · Publique em todas as redes de um lugar só";
export const SITE_DESCRIPTION = `Agende e publique fotos e vídeos no ${networksText(["INSTAGRAM", "FACEBOOK", "TIKTOK", "YOUTUBE", "PINTEREST", "THREADS", "BLUESKY", "X"])}, de forma independente em cada rede.`;

// Metadados de uma página pública: título, descrição, endereço canônico e cartão de compartilhamento.
// O Open Graph de uma página substitui o do layout inteiro, por isso repete siteName e locale aqui.
// Páginas com versão nos dois idiomas (hreflang): evita que o Google trate a versão em inglês como
// conteúdo duplicado e mostra a versão certa para cada país. Cada página aponta para a outra e para si.
export const HOME_LANGUAGES = { "pt-BR": "/", en: "/en", "x-default": "/" } as const;

export function pageMetadata({ title, description, path, fullTitle, languages, locale = "pt_BR" }: {
  title?: string; description: string; path: string; fullTitle?: string; languages?: Record<string, string>; locale?: string;
}): Metadata {
  const ogTitle = fullTitle ?? (title ? `${title} · ${SITE_NAME}` : undefined);
  return {
    // fullTitle vira o título da aba inteiro (sem o "· Postador.site" do modelo); sem ele, a página
    // herdaria o título da home em português.
    ...(fullTitle ? { title: { absolute: fullTitle } } : title ? { title } : {}),
    description,
    alternates: { canonical: path, ...(languages ? { languages } : {}) },
    openGraph: { type: "website", locale, siteName: SITE_NAME, url: path, description, images: [OG_IMAGE], ...(ogTitle ? { title: ogTitle } : {}) },
    twitter: { card: "summary_large_image", description, images: [OG_IMAGE.url], ...(ogTitle ? { title: ogTitle } : {}) },
  };
}
