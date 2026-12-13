// Contas de datas do calendário (fuso de São Paulo). Não usa banco.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  addDays, addMonths, calendarRange, calendarStatus, dayKeyOf, isDayKey, rangeTitle, startOfWeek,
  suggestedTimeForDay, zonedToUtc,
} from "@/lib/calendar";

test("dia em São Paulo, não em UTC", () => {
  // 01:30 UTC do dia 14 ainda é 22:30 do dia 13 em São Paulo (UTC-3).
  assert.equal(dayKeyOf(new Date("2026-12-14T01:30:00Z")), "2026-12-13");
  assert.equal(dayKeyOf(new Date("2026-12-14T03:00:00Z")), "2026-12-14");
});

test("hora de parede em São Paulo vira o instante UTC certo", () => {
  assert.equal(zonedToUtc("2026-12-13").toISOString(), "2026-12-13T03:00:00.000Z");
  assert.equal(zonedToUtc("2026-12-31", 23, 30).toISOString(), "2027-01-01T02:30:00.000Z");
});

test("valida YYYY-MM-DD", () => {
  assert.ok(isDayKey("2028-02-29"));
  assert.ok(!isDayKey("2026-02-29"));
  assert.ok(!isDayKey("2026-13-01"));
  assert.ok(!isDayKey("13/12/2026"));
  assert.ok(!isDayKey(undefined));
});

test("aritmética de dias e meses atravessa virada de mês e ano", () => {
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2026-03-01", -1), "2026-02-28");
  assert.equal(addMonths("2026-01-31", 1), "2026-02-01");
  assert.equal(addMonths("2026-01-15", -1), "2025-12-01");
  assert.equal(startOfWeek("2026-12-13"), "2026-12-13"); // domingo
  assert.equal(startOfWeek("2026-12-16"), "2026-12-13"); // quarta
});

test("visão semanal: domingo a sábado, com período em UTC", () => {
  const r = calendarRange("semana", "2026-12-16");
  assert.deepEqual(r.days, ["2026-12-13", "2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19"]);
  assert.equal(r.from.toISOString(), "2026-12-13T03:00:00.000Z");
  assert.equal(r.to.toISOString(), "2026-12-20T03:00:00.000Z");
  assert.equal(r.prev, "2026-12-09");
  assert.equal(r.next, "2026-12-23");
  assert.equal(rangeTitle(r), "13 de dez – 19 de dez de 2026");
});

test("visão mensal: semanas completas cobrindo o mês", () => {
  const dez = calendarRange("mes", "2026-12-13");
  assert.equal(dez.days[0], "2026-11-29");
  assert.equal(dez.days.at(-1), "2027-01-02");
  assert.equal(dez.days.length, 35);
  assert.equal(dez.prev, "2026-11-01");
  assert.equal(dez.next, "2027-01-01");
  assert.equal(rangeTitle(dez), "Dezembro de 2026");
  // Fevereiro de 2026 começa num domingo e tem 28 dias: exatamente 4 semanas.
  assert.equal(calendarRange("mes", "2026-02-10").days.length, 28);
  // Agosto de 2026 precisa de 6 semanas.
  assert.equal(calendarRange("mes", "2026-08-01").days.length, 42);
});

test("horário sugerido ao criar post a partir de um dia", () => {
  const now = new Date("2026-12-13T15:20:00Z"); // 12:20 em São Paulo
  assert.equal(suggestedTimeForDay("2026-12-20", now)?.toISOString(), "2026-12-20T12:00:00.000Z"); // 9h
  assert.equal(suggestedTimeForDay("2026-12-13", now)?.toISOString(), "2026-12-13T16:00:00.000Z"); // 13h
  assert.equal(suggestedTimeForDay("2026-12-12", now), null);
  assert.equal(suggestedTimeForDay("lixo", now), null);
});

test("status do post vira o status do calendário", () => {
  assert.equal(calendarStatus("SCHEDULED"), "agendada");
  assert.equal(calendarStatus("PUBLISHING"), "publicando");
  assert.equal(calendarStatus("DONE"), "publicada");
  assert.equal(calendarStatus("PARTIAL"), "parcial");
  assert.equal(calendarStatus("FAILED"), "erro");
});
