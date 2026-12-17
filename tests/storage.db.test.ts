// Servidor de arquivos (S3/Garage): cliente S3 mockado, nada sai para a internet. Precisa de PostgreSQL.
import assert from "node:assert/strict";
import fs from "node:fs";
import { Readable } from "node:stream";
import { after, afterEach, beforeEach, test } from "node:test";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { mockClient } from "aws-sdk-client-mock";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { releaseMedia, saveUpload } from "@/lib/media";
import { dropLocalCopy, localCopy, readFile, setS3ClientForTests } from "@/lib/storage";
import { cleanup, seedWorkspace } from "./helpers";

const s3 = mockClient(S3Client);
// Corpo de resposta do S3: stream do Node que também sabe virar stream web.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const body = (b: Buffer): any => Object.assign(Readable.from([b]), { transformToWebStream: () => Readable.toWeb(Readable.from([b])) });

beforeEach(() => {
  s3.reset();
  env.S3_BUCKET = "postador-midia";
  setS3ClientForTests(new S3Client({ region: "garage", credentials: { accessKeyId: "a", secretAccessKey: "b" } }));
});
afterEach(() => {
  env.S3_BUCKET = undefined;
  setS3ClientForTests(null);
});
after(async () => {
  await cleanup();
  await db.$disconnect();
});

test("envio vai para o servidor de arquivos e não fica no disco", async () => {
  s3.on(PutObjectCommand).resolves({});
  const { workspace } = await seedWorkspace();
  const media = await saveUpload({ workspaceId: workspace.id, mime: "image/jpeg", body: Readable.from([Buffer.alloc(2048, 1)]), maxBytes: 10_000 });
  const put = s3.commandCalls(PutObjectCommand)[0].args[0].input;
  assert.equal(put.Bucket, "postador-midia");
  assert.equal(put.Key, media.fileName);
  assert.equal(put.ContentType, "image/jpeg");
  assert.equal(media.size, 2048);
  assert.equal(fs.readdirSync(`${env.UPLOAD_DIR}/.parts`).filter((f) => f === media.fileName).length, 0, "temporário apagado");

  s3.on(DeleteObjectCommand).resolves({});
  await releaseMedia(media.id);
  assert.equal(s3.commandCalls(DeleteObjectCommand)[0].args[0].input.Key, media.fileName);
});

test("arquivo acima do limite não sobe", async () => {
  const { workspace } = await seedWorkspace();
  await assert.rejects(saveUpload({ workspaceId: workspace.id, mime: "video/mp4", body: Readable.from([Buffer.alloc(5000)]), maxBytes: 1000 }), /limite/);
  assert.equal(s3.commandCalls(PutObjectCommand).length, 0);
});

test("/media lê do servidor de arquivos repassando o Range (vídeos)", async () => {
  s3.on(GetObjectCommand, { Key: "abc.mp4", Range: "bytes=0-3" }).resolves({ Body: body(Buffer.from("1234")), ContentLength: 4, ContentRange: "bytes 0-3/100" });
  const r = await readFile("abc.mp4", "bytes=0-3");
  assert.equal(r?.length, 4);
  assert.equal(r?.size, 100);
  assert.equal(r?.range, "bytes 0-3/100");

  s3.on(GetObjectCommand, { Key: "sumiu.jpg" }).rejects(Object.assign(new Error("x"), { name: "NoSuchKey" }));
  assert.equal(await readFile("sumiu.jpg"), null);
});

test("na hora de publicar, baixa uma cópia local e apaga depois", async () => {
  s3.on(GetObjectCommand, { Key: "pub.jpg" }).resolves({ Body: body(Buffer.from("conteudo")) });
  const p = await localCopy("pub.jpg");
  assert.equal(fs.readFileSync(p, "utf8"), "conteudo");
  dropLocalCopy("pub.jpg");
  assert.equal(fs.existsSync(p), false);
});
