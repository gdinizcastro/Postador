// Limites por tempo no Redis (contam em todas as instâncias e sobrevivem ao reinício do app).
import crypto from "node:crypto";
import type IORedis from "ioredis";
import { redis } from "./queue";

let conn: IORedis | undefined;

// Conta mais um uso de `key` e diz se ainda está dentro do limite na janela.
export async function withinLimit(key: string, max: number, windowSeconds: number) {
  conn ??= redis();
  const k = `limite:${key}`;
  const res = await conn.multi().incr(k).expire(k, windowSeconds, "NX").exec();
  return Number(res?.[0]?.[1]) <= max;
}

// Para não guardar endereço de internet nem e-mail nas chaves.
export const limitId = (v: string) => crypto.createHash("sha256").update(v).digest("hex").slice(0, 24);

export function closeRateLimit() {
  conn?.disconnect();
  conn = undefined;
}
