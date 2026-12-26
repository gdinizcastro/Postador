// Lê o e-mail original (MIME) que chega da Cloudflare. Nada de HTML sai daqui: só texto.
import crypto from "node:crypto";
import PostalMime, { type Header } from "postal-mime";
import { htmlToText } from "./html";

export const TEXT_MAX = 50_000;

export type InboundEmail = {
  from: string;
  name: string;
  subject: string;
  text: string;
  cut: boolean;
  files: string[];
  messageId: string;
  refs: string[]; // Message-IDs citados em In-Reply-To e References
  trusted: boolean;
  auto: boolean; // resposta automática, lista de e-mails, aviso de erro ou "não responda"
  bulk: boolean; // envio em massa: propaganda, boletim, lista ou "não responda"
};

const oneLine = (s: string, max: number) => s.replace(/[\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
const ids = (v: string | undefined) => (v ?? "").slice(0, 20_000).match(/<[^<>\s]{3,300}>/g) ?? [];

// Mesmo domínio ou subdomínio um do outro (DKIM/SPF "alinhado", modo relaxado).
const aligned = (a: string, b: string) => !!a && !!b && a.includes(".") && b.includes(".") && (a === b || a.endsWith(`.${b}`) || b.endsWith(`.${a}`));

// Só vale o PRIMEIRO Authentication-Results, e só se for da Cloudflare: os seguintes podem ter sido
// escritos por quem mandou. Comentários e trechos entre aspas são descartados pelo mesmo motivo.
export function senderConfirmed(headers: Pick<Header, "key" | "value">[], fromDomain: string) {
  if (headers.filter((h) => h.key === "from").length !== 1) return false;
  const value = headers.find((h) => h.key === "authentication-results")?.value;
  if (!value) return false;
  const [server, ...results] = value.replace(/"[^"]*"/g, "").replace(/\([^()]*\)/g, "").split(";").map((s) => s.trim().toLowerCase());
  if (server.split(/\s+/)[0] !== "mx.cloudflare.net") return false;
  const dmarc = results.find((r) => r.startsWith("dmarc="));
  if (dmarc?.startsWith("dmarc=pass")) return true;
  if (dmarc?.startsWith("dmarc=fail")) return false;
  // Domínio sem DMARC: DKIM ou SPF aprovados para o mesmo domínio do remetente.
  return results.some((r) => {
    const domain = r.startsWith("dkim=pass") ? r.match(/\bheader\.d=([^\s;]+)/)?.[1]
      : r.startsWith("spf=pass") ? r.match(/\bsmtp\.mailfrom=(?:[^\s;@]*@)?([^\s;@]+)/)?.[1] : undefined;
    return !!domain && aligned(domain, fromDomain);
  });
}

const header = (headers: Header[], k: string) => headers.find((h) => h.key === k)?.value.trim().toLowerCase();

// Sinais que os sistemas de e-mail marketing põem na mensagem (o link de descadastro é exigido pelo Gmail e pelo Yahoo).
const isBulk = (headers: Header[], from: string) =>
  /^(bulk|list|junk)/.test(header(headers, "precedence") ?? "")
  || ["list-id", "list-unsubscribe", "feedback-id", "x-campaign-id", "x-campaignid"].some((k) => header(headers, k) !== undefined)
  || /^((no|nao|não)[-_.]?(reply|responda|responder)|do-?not-?reply|newsletter|marketing)([+\-_.].*)?@/.test(from);

function isAutomatic(headers: Header[], from: string) {
  const get = (k: string) => header(headers, k);
  const submitted = get("auto-submitted");
  return (!!submitted && !submitted.startsWith("no"))
    || isBulk(headers, from)
    || get("precedence")?.startsWith("auto_reply")
    || ["x-autoreply", "x-autorespond"].some((k) => get(k) !== undefined)
    || get("return-path") === "<>"
    || /^(mailer-daemon|postmaster|bounces?)([+\-_.].*)?@/.test(from);
}

// Lança erro se o e-mail passar dos limites de leitura ou não tiver remetente.
export async function parseInbound(raw: Uint8Array, truncated = false): Promise<InboundEmail> {
  const mail = await PostalMime.parse(raw, { maxNestingDepth: 8, maxPartCount: 60, maxRfc822NestingDepth: 2, maxHeadersSize: 256 * 1024, maxForwardedAddresses: 200 });
  const from = (mail.from?.address ?? "").trim().toLowerCase();
  if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(from) || from.length > 254) throw new Error("e-mail sem remetente válido");
  const body = (mail.text?.trim() ? mail.text : htmlToText(mail.html ?? "")).replace(/\r\n?/g, "\n").replace(/\u0000/g, "").trim();
  return {
    from,
    name: oneLine(mail.from?.name ?? "", 120) || from.split("@")[0],
    subject: oneLine(mail.subject ?? "", 200) || "(sem assunto)",
    text: body.slice(0, TEXT_MAX) || "(mensagem sem texto)",
    cut: truncated || body.length > TEXT_MAX,
    files: mail.attachments.map((a) => oneLine(a.filename ?? "", 150) || "sem nome").slice(0, 60),
    // Sem Message-ID, o próprio conteúdo identifica a mensagem (entrega repetida não duplica).
    messageId: ids(mail.messageId)[0] ?? `<${crypto.createHash("sha256").update(raw).digest("hex")}@sem-id>`,
    refs: [...new Set([...ids(mail.inReplyTo), ...ids(mail.references)])].slice(-50),
    trusted: senderConfirmed(mail.headers, from.split("@")[1]),
    auto: isAutomatic(mail.headers, from),
    bulk: isBulk(mail.headers, from),
  };
}
