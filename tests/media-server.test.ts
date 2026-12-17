// Servidor de /media do worker: tamanho (Content-Length), pedaços (Range), HEAD e 404.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import type { AddressInfo } from "node:net";
import { after, test } from "node:test";
import { env } from "@/lib/env";
import { startMediaServer } from "@/worker/media-server";

const server = startMediaServer(0);
after(() => server.close());
const base = async () => {
  if (!server.listening) await new Promise((r) => server.once("listening", r));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
};

fs.mkdirSync(env.UPLOAD_DIR, { recursive: true });
const name = `ms${Date.now()}.jpg`;
fs.writeFileSync(path.resolve(env.UPLOAD_DIR, name), Buffer.alloc(5000, 3));
after(() => fs.rmSync(path.resolve(env.UPLOAD_DIR, name), { force: true }));

test("GET devolve o arquivo inteiro com Content-Length", async () => {
  const r = await fetch(`${await base()}/media/${name}`);
  assert.equal(r.status, 200);
  assert.equal(r.headers.get("content-length"), "5000");
  assert.equal(r.headers.get("content-type"), "image/jpeg");
  assert.equal((await r.arrayBuffer()).byteLength, 5000);
});

test("Range devolve 206 com o pedaço pedido", async () => {
  const r = await fetch(`${await base()}/media/${name}`, { headers: { Range: "bytes=0-99" } });
  assert.equal(r.status, 206);
  assert.equal(r.headers.get("content-length"), "100");
  assert.equal(r.headers.get("content-range"), "bytes 0-99/5000");
  assert.equal((await r.arrayBuffer()).byteLength, 100);
});

test("HEAD informa o tamanho sem corpo; arquivo inexistente ou nome estranho dá 404", async () => {
  const h = await fetch(`${await base()}/media/${name}`, { method: "HEAD" });
  assert.equal(h.status, 200);
  assert.equal(h.headers.get("content-length"), "5000");
  assert.equal((await fetch(`${await base()}/media/nao-existe.jpg`)).status, 404);
  assert.equal((await fetch(`${await base()}/media/..%2F.env`)).status, 404);
});
