// Páginas feitas para uma busca específica no Google (rodapé, sitemap e "Veja também" leem daqui).
// Para criar outra (ex.: Pinterest, TikTok), faça a página com o GuidePage e acrescente uma linha.
export type GuidePath = "/alternativa-ao-mlabs" | "/agendar-posts-no-bluesky" | "/agendar-posts-no-threads";

export const GUIDES: { path: GuidePath; label: string; short: string }[] = [
  { path: "/agendar-posts-no-bluesky", label: "Agendar posts no Bluesky", short: "Fotos e vídeos na hora marcada, também no plano Grátis." },
  { path: "/agendar-posts-no-threads", label: "Agendar posts no Threads", short: "Agende no Threads junto com as suas outras redes." },
  { path: "/alternativa-ao-mlabs", label: "Alternativa ao mLabs", short: "Preços e recursos lado a lado, com as fontes." },
];
