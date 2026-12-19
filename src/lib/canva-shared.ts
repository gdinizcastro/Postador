// Partes da integração com o Canva usadas também no navegador (sem tokens nem banco).

// Formatos para começar um design em branco no Canva (quando ainda não há foto escolhida).
export const CANVA_FORMATS = {
  feed: { label: "Feed 4:5", width: 1080, height: 1350 },
  quadrado: { label: "Quadrado 1:1", width: 1080, height: 1080 },
  story: { label: "Story e Reels 9:16", width: 1080, height: 1920 },
  horizontal: { label: "Horizontal 1,91:1", width: 1200, height: 628 },
} as const;
export type CanvaFormat = keyof typeof CANVA_FORMATS;
export const isCanvaFormat = (v: unknown): v is CanvaFormat => typeof v === "string" && v in CANVA_FORMATS;

// Limites do Canva para design de tamanho livre: cada lado de 40 a 8000 px e no máximo 25 milhões de px².
// Reduz mantendo a proporção (uma foto de 12000 × 9000 vira 5773 × 4330).
export function fitCanvaSize(width: number, height: number) {
  let scale = Math.min(1, 8000 / Math.max(width, height));
  if (width * height * scale * scale > 25_000_000) scale = Math.sqrt(25_000_000 / (width * height));
  const fit = (v: number) => Math.max(40, Math.min(8000, Math.floor(v * scale)));
  return { width: fit(width), height: fit(height) };
}

// O app do Canva só atende o público depois da revisão do Canva. Até lá o site anuncia "em breve".
// Quando o Canva aprovar (e o teste real passar), mude para true: os textos do site perdem o "em breve".
export const CANVA_LAUNCHED = false;
export const CANVA_SOON_PT = CANVA_LAUNCHED ? "" : " (em breve)";
