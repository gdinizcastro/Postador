// Espera entre consultas de status das redes. Nos testes (APIs mockadas) não espera.
export const sleep = (ms: number) => new Promise((r) => setTimeout(r, process.env.NODE_ENV === "test" ? 0 : ms));
export const form = (obj: Record<string, string>) => new URLSearchParams(obj);

// fetch que devolve JSON e transforma erros das APIs em mensagens legíveis.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function jfetch<T = any>(url: string, opts?: RequestInit): Promise<T> {
  const r = await fetch(url, opts);
  const text = await r.text();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let j: any;
  try {
    j = JSON.parse(text);
  } catch {
    j = { raw: text };
  }
  // TikTok devolve error.code = "ok" em respostas de sucesso.
  const apiError = j.error && !(typeof j.error === "object" && j.error.code === "ok") ? j.error : null;
  if (!r.ok || apiError) {
    const msg = (apiError && (apiError.message || apiError.code)) || j.error_description || j.detail || j.raw || `HTTP ${r.status}`;
    throw new Error(typeof msg === "string" ? msg : JSON.stringify(msg));
  }
  return j as T;
}
