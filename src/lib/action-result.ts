import { LimitError } from "./limits";
import { NotFoundError } from "./companies";

// Converte erros esperados (limite do plano, item inexistente) numa mensagem para a tela.
// Erros inesperados continuam subindo para o tratamento padrão do Next.
export async function userMessageOf(fn: () => Promise<unknown>): Promise<string | null> {
  try {
    await fn();
    return null;
  } catch (e) {
    if (e instanceof LimitError || e instanceof NotFoundError) return e.message;
    throw e;
  }
}

export const withQuery = (path: string, params: Record<string, string | null | undefined>) => {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) q.set(k, v);
  const s = q.toString();
  return s ? `${path}?${s}` : path;
};
