// Proporção aceita no feed do Instagram (usado no servidor e no formulário de publicação).
export const IG_MIN_RATIO = 4 / 5;
export const IG_MAX_RATIO = 1.91;

// Tamanho final para caber na faixa aceita (null = já serve como está).
export function instagramFrame(width: number, height: number): { width: number; height: number } | null {
  const r = width / height;
  if (r < IG_MIN_RATIO - 0.005) return { width: Math.ceil(height * IG_MIN_RATIO), height };
  if (r > IG_MAX_RATIO + 0.005) return { width, height: Math.ceil(width / IG_MAX_RATIO) };
  return null;
}
