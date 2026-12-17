// Monitor do servidor de arquivos: leitura do status.json gerado lá.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseStorageStatus } from "@/lib/storage-status";

test("status.json válido vira volumes; mais de 20 minutos sem atualizar acende o aviso", () => {
  const now = new Date("2026-12-17T21:00:00Z");
  const raw = { generatedAt: now.getTime() / 1000 - 60, volumes: [{ name: "Mídias", mount: "/srv/pessoal", total: 100, used: 40, free: 60 }], memTotal: 10, memFree: 4, load: 0.5, cpus: 1 };
  const s = parseStorageStatus(raw, now);
  assert.ok(s.ok);
  if (!s.ok) return;
  assert.equal(s.stale, false);
  assert.deepEqual(s.volumes[0], { name: "Mídias", mount: "/srv/pessoal", total: 100, used: 40, free: 60 });
  assert.equal(s.load, 0.5);
  const old = parseStorageStatus({ ...raw, generatedAt: now.getTime() / 1000 - 30 * 60 }, now);
  assert.ok(old.ok && old.stale);
});

test("resposta estranha vira erro legível", () => {
  assert.equal(parseStorageStatus(null).ok, false);
  assert.equal(parseStorageStatus({ volumes: [] }).ok, false);
  assert.equal(parseStorageStatus({ generatedAt: 1, volumes: "x" }).ok, false);
});
