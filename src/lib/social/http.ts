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
    // Bluesky (XRPC) devolve { error: "ExpiredToken", message: "..." }; o Threads usa error_message.
    if (typeof apiError === "string" && j.message) {
      throw new Error(j.message.includes(apiError) ? j.message : `${apiError}: ${j.message}`);
    }
    let msg = (apiError && (apiError.message || apiError.code)) || j.error_description || j.error_message
      // Pinterest devolve { code: 29, message: "..." }.
      || (typeof j.message === "string" && (j.code !== undefined ? `${j.code}: ${j.message}` : j.message)) || j.detail || j.raw || `HTTP ${r.status}`;
    if (typeof msg !== "string") msg = JSON.stringify(msg);
    // Inclui o código do erro (ex.: unaudited_client_can_only_post_to_private_accounts) quando a mensagem é genérica.
    if (apiError && typeof apiError.code === "string" && apiError.message && !msg.includes(apiError.code)) msg = `${apiError.code}: ${msg}`;
    throw new Error(msg);
  }
  return j as T;
}
