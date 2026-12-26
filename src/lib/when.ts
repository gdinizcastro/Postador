import { PostError } from "./posts";

// Data ISO 8601. Sem fuso, vale o horário de Brasília (-03:00, sem horário de verão).
export function parseWhen(raw?: string | null): Date {
  if (!raw || !raw.trim() || raw.trim().toLowerCase() === "agora") return new Date();
  const s = raw.trim();
  const withZone = /([zZ]|[+-]\d{2}:?\d{2})$/.test(s) || !s.includes("T") ? s : `${s}-03:00`;
  const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(withZone) ? `${withZone}T09:00:00-03:00` : withZone);
  if (Number.isNaN(d.getTime())) throw new PostError(`Data inválida: "${raw}". Use o formato 2026-12-20T18:30 (horário de Brasília).`);
  return d;
}
