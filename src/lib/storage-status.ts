import { env } from "./env";

// Espaço do servidor de arquivos (VPS separado). Lá, um timer grava um status.json com os volumes
// (deploy/servidor-arquivos/postador-status.sh) e o Caddy entrega só com o token.
export type StorageVolume = { name: string; mount: string; total: number; used: number; free: number };
export type StorageStatus =
  | { ok: true; generatedAt: Date; stale: boolean; volumes: StorageVolume[]; memTotal?: number; memFree?: number; load?: number; cpus?: number }
  | { ok: false; error: string };

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

export function parseStorageStatus(raw: unknown, now = new Date()): StorageStatus {
  const r = raw as Record<string, unknown> | null;
  if (!r || !Array.isArray(r.volumes)) return { ok: false, error: "Resposta sem a lista de volumes." };
  const generatedAt = new Date(typeof r.generatedAt === "number" ? r.generatedAt * 1000 : String(r.generatedAt));
  if (Number.isNaN(generatedAt.getTime())) return { ok: false, error: "Resposta sem data." };
  const volumes = r.volumes.map((v: Record<string, unknown>) => ({
    name: String(v.name ?? v.mount ?? "?"), mount: String(v.mount ?? ""),
    total: num(v.total), used: num(v.used), free: num(v.free),
  }));
  return {
    ok: true, generatedAt, volumes,
    // O timer roda a cada 5 minutos; mais de 20 sem atualizar = algo parou lá.
    stale: now.getTime() - generatedAt.getTime() > 20 * 60_000,
    memTotal: num(r.memTotal) || undefined, memFree: num(r.memFree) || undefined,
    load: typeof r.load === "number" ? r.load : undefined, cpus: num(r.cpus) || undefined,
  };
}

export async function fetchStorageStatus(): Promise<StorageStatus | null> {
  if (!env.STORAGE_STATUS_URL) return null;
  try {
    const res = await fetch(env.STORAGE_STATUS_URL, {
      headers: env.STORAGE_STATUS_TOKEN ? { Authorization: `Bearer ${env.STORAGE_STATUS_TOKEN}` } : {},
      signal: AbortSignal.timeout(4000),
      cache: "no-store",
    });
    if (!res.ok) return { ok: false, error: `O servidor de arquivos respondeu ${res.status}.` };
    return parseStorageStatus(await res.json());
  } catch (e) {
    return { ok: false, error: (e as Error).name === "TimeoutError" ? "O servidor de arquivos não respondeu em 4 segundos." : "Não foi possível falar com o servidor de arquivos." };
  }
}
