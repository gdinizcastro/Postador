// Plugin do WordPress: a versão é a mesma em todo lugar e o .zip publicado foi gerado do código atual.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import zlib from "node:zlib";
import { WORDPRESS_PLUGIN } from "@/lib/wordpress";

const root = path.resolve("wordpress/postador");
const read = (f: string) => fs.readFileSync(path.join(root, f), "utf8");

// Arquivos de um .zip simples (o que o wordpress/build.py gera): nome => conteúdo.
function unzip(file: string) {
  const b = fs.readFileSync(file);
  const files = new Map<string, Buffer>();
  for (let i = 0; b.readUInt32LE(i) === 0x04034b50; ) {
    const size = b.readUInt32LE(i + 18);
    const nameEnd = i + 30 + b.readUInt16LE(i + 26);
    const start = nameEnd + b.readUInt16LE(i + 28);
    files.set(b.toString("utf8", i + 30, nameEnd), zlib.inflateRawSync(b.subarray(start, start + size)));
    i = start + size;
  }
  return files;
}

test("versão igual no plugin, no readme, no aviso de atualização e no site", () => {
  const { version } = WORDPRESS_PLUGIN;
  assert.equal(read("postador.php").match(/^ \* Version:\s+(\S+)/m)?.[1], version);
  assert.equal(read("postador.php").match(/'POSTADOR_VERSION', '([^']+)'/)?.[1], version);
  assert.equal(read("readme.txt").match(/^Stable tag: (\S+)/m)?.[1], version);
  const info = JSON.parse(fs.readFileSync("public/downloads/postador-wordpress.json", "utf8"));
  assert.equal(info.version, version);
  assert.equal(info.package, `https://postador.site${WORDPRESS_PLUGIN.href}`);
});

test("o .zip publicado tem o código atual (senão, rode python3 wordpress/build.py)", () => {
  const zip = unzip(path.join("public", WORDPRESS_PLUGIN.href));
  const source = fs.readdirSync(root, { recursive: true, withFileTypes: true }).filter((f) => f.isFile())
    .map((f) => path.relative(path.dirname(root), path.join(f.parentPath, f.name)));
  assert.deepEqual([...zip.keys()].sort(), source.sort());
  for (const [name, data] of zip) assert.ok(data.equals(fs.readFileSync(path.join("wordpress", name))), name);
});
