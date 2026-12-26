// Recebe os e-mails de contato@ vindos do Email Worker da Cloudflare (código em /admin/tickets/email).
import { after } from "next/server";
import { withinLimit } from "@/lib/rate-limit";
import { afterReceived, markInbound, receiveEmail } from "@/lib/tickets";
import { parseInbound, type InboundEmail } from "@/lib/tickets/parse-email";
import { INBOUND_HEADER, INBOUND_MAX, inboundKeyValid } from "@/lib/tickets/worker-code";

// Lê no máximo `max` bytes; null se passar disso.
async function readCapped(req: Request, max: number) {
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const c of (req.body ?? []) as unknown as AsyncIterable<Uint8Array>) {
    size += c.length;
    if (size > max) return null;
    chunks.push(c);
  }
  return new Uint8Array(Buffer.concat(chunks));
}

const reply = (status: number, resultado: string) => Response.json({ resultado }, { status });

export async function POST(req: Request) {
  // A chave é conferida antes de ler o conteúdo.
  if (!inboundKeyValid(req.headers.get(INBOUND_HEADER))) return reply(403, "chave inválida");
  if (!(await withinLimit("ticket:entrada", 300, 3600))) return reply(429, "muitas mensagens");
  const raw = await readCapped(req, INBOUND_MAX);
  if (!raw) return reply(413, "mensagem grande demais");
  let mail: InboundEmail;
  try {
    mail = await parseInbound(raw, req.headers.get("x-cortado") === "1");
  } catch (e) {
    console.error(`[tickets] e-mail não lido: ${(e as { code?: string }).code ?? (e as Error).name}`);
    return reply(422, "e-mail não lido");
  }
  const r = await receiveEmail(mail);
  await markInbound();
  // De desconhecidos nada sai pelo Brevo: a cópia do e-mail já chega na caixa e o ticket aparece no painel.
  if ((r.kind === "new" || r.kind === "message") && r.known)
    after(() => afterReceived(r.ticket, { isNew: r.kind === "new", confirm: mail.trusted && !mail.auto }));
  return reply(200, r.kind);
}
