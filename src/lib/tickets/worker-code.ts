// Entrada de e-mails: chave e código do Email Worker da Cloudflare.
import crypto from "node:crypto";
import { BASE_URL, env } from "../env";

// Cabeçalho próprio: proxies costumam mexer no Authorization.
export const INBOUND_HEADER = "x-postador-chave";
export const INBOUND_PATH = "/api/tickets/entrada";
export const INBOUND_MAX = 2_000_000;

// Calculada do segredo do servidor: não fica no banco e gerar o código de novo não muda a chave.
export const inboundKey = () => crypto.createHmac("sha256", env.BETTER_AUTH_SECRET).update("tickets:entrada-de-email").digest("base64url");

export function inboundKeyValid(got: string | null) {
  const hash = (s: string) => crypto.createHash("sha256").update(s).digest();
  return crypto.timingSafeEqual(hash(got ?? ""), hash(inboundKey()));
}

export const workerCode = (copyTo: string) => `const ENTRADA = ${JSON.stringify(BASE_URL + INBOUND_PATH)}
const CHAVE = ${JSON.stringify(inboundKey())}
const COPIA = ${JSON.stringify(copyTo)}
const LIMITE = ${INBOUND_MAX}

export default {
  async email(message) {
    let ticket = false
    try {
      const inteiro = new Uint8Array(await new Response(message.raw).arrayBuffer())
      const resposta = await fetch(ENTRADA, {
        method: 'POST',
        headers: { 'X-Postador-Chave': CHAVE, 'Content-Type': 'message/rfc822', 'X-Cortado': inteiro.length > LIMITE ? '1' : '0' },
        body: inteiro.slice(0, LIMITE),
        signal: AbortSignal.timeout(15000)
      })
      ticket = resposta.ok
      if (!ticket) console.error('O Postador respondeu', resposta.status)
    } catch (erro) {
      console.error('O Postador não respondeu:', erro.message)
    }
    try {
      await message.forward(COPIA)
    } catch (erro) {
      console.error('A cópia não saiu:', erro.message)
      if (!ticket) throw erro
    }
  }
}
`;
