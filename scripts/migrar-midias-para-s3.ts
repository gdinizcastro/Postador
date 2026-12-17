// Copia para o servidor de arquivos (S3/Garage) as mídias que ainda estão no disco (UPLOAD_DIR).
// Rodar uma vez, depois de configurar S3_* no .env:
//   docker compose run --rm worker npx tsx scripts/migrar-midias-para-s3.ts
// Não apaga nada do disco: confira e depois limpe o volume "uploads" à mão.
import fs from "node:fs";
import path from "node:path";
import { Upload } from "@aws-sdk/lib-storage";
import { env } from "../src/lib/env";
import { MEDIA_TYPES } from "../src/lib/media";
import { fileExists, s3, usesS3 } from "../src/lib/storage";

const MIME = Object.fromEntries(Object.entries(MEDIA_TYPES).map(([mime, t]) => [t.ext, mime]));

async function main() {
  if (!usesS3()) throw new Error("Configure S3_BUCKET (e as demais S3_*) no .env antes.");
  const files = fs.existsSync(env.UPLOAD_DIR) ? fs.readdirSync(env.UPLOAD_DIR).filter((f) => /^[\w-]+\.[a-z0-9]+$/.test(f)) : [];
  let sent = 0;
  for (const f of files) {
    if (await fileExists(f)) continue;
    const full = path.resolve(env.UPLOAD_DIR, f);
    await new Upload({ client: s3(), params: {
      Bucket: env.S3_BUCKET, Key: f, Body: fs.createReadStream(full), ContentType: MIME[path.extname(f)] ?? "application/octet-stream",
    } }).done();
    sent++;
  }
  console.log(`${files.length} arquivo(s) no disco, ${sent} enviado(s) ao servidor de arquivos.`);
}

main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
