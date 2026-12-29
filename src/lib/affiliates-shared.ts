// Regras do programa de afiliados (decididas pelo Gustavo em 29/12/2026). Sem banco: usado também nas telas.
// - Plano mensal: a comissão é o valor da 2ª mensalidade paga pelo cliente indicado.
// - Plano anual: 2 mensalidades (o anual custa 10, então 1/5 do que foi pago).
// - Uma comissão por cliente, liberada 7 dias depois do pagamento.
// - Pagamento por Pix todo dia 10, a partir de R$ 100 acumulados.
import { YEARLY_MONTHS_CHARGED } from "./plans";
import type { BillingCycle } from "@/generated/prisma/enums";

export const AFFILIATE_COOKIE = "postador_afiliado";
export const AFFILIATE_COOKIE_DAYS = 60;
export const COMMISSION_HOLD_DAYS = 7;
export const MIN_PAYOUT_CENTS = 100_00;
export const PAYOUT_DAY = 10;
export const YEARLY_COMMISSION_MONTHS = 2;
export const MONTHLY_COMMISSION_PAYMENT = 2; // a comissão do mensal sai na 2ª mensalidade paga

export const formatCents = (c: number) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

// Comissão gerada por um pagamento (0 = este pagamento não gera comissão).
// monthlyPaid = quantas mensalidades o cliente já pagou, contando esta.
export function commissionFor(cycle: BillingCycle, amountCents: number, monthlyPaid: number) {
  if (cycle === "YEARLY") return Math.round((amountCents / YEARLY_MONTHS_CHARGED) * YEARLY_COMMISSION_MONTHS);
  return monthlyPaid >= MONTHLY_COMMISSION_PAYMENT ? amountCents : 0;
}

// Dia 10, 00:00 em Brasília (UTC-3, sem horário de verão).
const payday = (year: number, month: number) => new Date(Date.UTC(year, month, PAYOUT_DAY, 3));
const inBrazil = (d: Date) => new Date(d.getTime() - 3 * 3600_000);

// O dia 10 mais recente (hoje, se for dia 10) e o próximo.
export function lastPayday(now = new Date()) {
  const d = inBrazil(now);
  return payday(d.getUTCFullYear(), d.getUTCMonth() - (d.getUTCDate() < PAYOUT_DAY ? 1 : 0));
}
export function nextPayday(now = new Date()) {
  const d = inBrazil(now);
  return payday(d.getUTCFullYear(), d.getUTCMonth() + (d.getUTCDate() < PAYOUT_DAY ? 0 : 1));
}

// ---------- Dados do afiliado ----------

const digits = (v: string) => v.replace(/\D/g, "");

function checkDigit(nums: number[], weights: number[]) {
  const r = nums.reduce((s, n, i) => s + n * weights[i], 0) % 11;
  return r < 2 ? 0 : 11 - r;
}

// CPF ou CNPJ só com números/letras (o CNPJ novo aceita letras), ou null se inválido.
export function parseDocument(v: string): string | null {
  const s = v.toUpperCase().replace(/[^0-9A-Z]/g, "");
  if (/^(.)\1+$/.test(s)) return null;
  const n = [...s].map((c) => c.charCodeAt(0) - 48);
  if (/^\d{11}$/.test(s)) {
    const d1 = checkDigit(n.slice(0, 9), [10, 9, 8, 7, 6, 5, 4, 3, 2]);
    const d2 = checkDigit(n.slice(0, 10), [11, 10, 9, 8, 7, 6, 5, 4, 3, 2]);
    return d1 === n[9] && d2 === n[10] ? s : null;
  }
  if (/^[0-9A-Z]{12}\d{2}$/.test(s)) {
    const w = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    return checkDigit(n.slice(0, 12), w.slice(1)) === n[12] && checkDigit(n.slice(0, 13), w) === n[13] ? s : null;
  }
  return null;
}

// Chave Pix: CPF/CNPJ, e-mail, celular (+55...) ou chave aleatória. Devolve no formato do Pix, ou null.
// Onze números podem ser CPF ou celular com DDD: vale CPF se os dígitos conferem.
export function parsePixKey(v: string): string | null {
  const s = v.trim();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) && s.length <= 77) return s.toLowerCase();
  if (/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(s)) return s.toLowerCase();
  const doc = s.startsWith("+") ? null : parseDocument(s);
  if (doc) return doc;
  if (!/^\+?[\d\s().-]+$/.test(s)) return null;
  const d = digits(s);
  const local = d.length > 11 && d.startsWith("55") ? d.slice(2) : d;
  return /^[1-9]{2}9\d{8}$/.test(local) ? `+55${local}` : null;
}

// Código do link: letras minúsculas, números e hífen.
export const isCode = (v: string) => /^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])$/.test(v);
export const slugify = (name: string) =>
  name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 20).replace(/^-+|-+$/g, "");

// O afiliado não vê os dados do cliente: só o começo do nome.
export const maskName = (name: string | null | undefined) => {
  const first = (name ?? "").trim().split(/\s+/)[0];
  return first ? `${first.slice(0, 2)}***` : "Cliente";
};
