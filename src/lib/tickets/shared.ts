// Regras dos tickets usadas também no navegador (sem banco nem Node).
export const TICKET_SUBJECTS = ["Dúvida sobre o sistema", "Planos e pagamento", "Problema para resolver", "Sugestão", "Outro assunto"] as const;

export const MESSAGE_MIN = 10;
export const MESSAGE_MAX = 2000;
export const REPLY_MAX = 5000;

// Provedores usados por muita gente: bloquear o domínio inteiro barraria clientes.
const SHARED_DOMAINS = /^(gmail|googlemail|hotmail|outlook|live|msn|yahoo|ymail|icloud|me|mac|aol|proton|protonmail|gmx|zoho|uol|bol|terra|ig|globo|globomail|r7|oi)\.(com|net|me|org)(\.[a-z]{2})?$/;
export const domainOf = (email: string) => email.split("@")[1] ?? "";
export const canBlockDomain = (email: string) => !SHARED_DOMAINS.test(domainOf(email));

export type TicketFormState = { status: "idle" } | { status: "ok"; code: string | null } | { status: "error"; message: string };

const EMAIL_QUOTE = [
  /^(em|on|el|le) .{4,200} (escreveu|wrote|escribió|a écrit) ?:$/i,
  /^-{2,} ?(mensagem original|original message|mensagem encaminhada|forwarded message) ?-{2,}$/i,
  /^_{10,}$/,
];

// Separa o que a pessoa escreveu agora da conversa antiga que o programa de e-mail repete embaixo.
export function splitQuoted(text: string): { fresh: string; quoted: string } {
  const lines = text.split("\n");
  const at = lines.findIndex((raw, i) => {
    const line = raw.trim().slice(0, 300);
    if (!line) return false;
    // "Em seg., 1 de jan. de 2026, Fulano <a@b.c>" costuma quebrar em duas linhas.
    const joined = `${line} ${(lines[i + 1] ?? "").trim().slice(0, 300)}`.trim();
    if (EMAIL_QUOTE.some((re) => re.test(line) || re.test(joined))) return true;
    if (/^(de|from): /i.test(line)) return lines.slice(i + 1, i + 5).some((l) => /^(enviad[ao]( em)?|sent|para|to|date|data): /i.test(l.trim().slice(0, 300)));
    // Só ">" daqui até o fim.
    return line.startsWith(">") && lines.slice(i).every((l) => !l.trim() || l.trim().startsWith(">"));
  });
  const fresh = at < 0 ? text : lines.slice(0, at).join("\n");
  return at < 0 || !fresh.trim() ? { fresh: text.trim(), quoted: "" } : { fresh: fresh.trim(), quoted: lines.slice(at).join("\n").trim() };
}
