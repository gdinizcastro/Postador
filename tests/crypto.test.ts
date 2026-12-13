import assert from "node:assert/strict";
import { test } from "node:test";
import { decrypt, encrypt } from "@/lib/crypto";

test("criptografa e descriptografa tokens", () => {
  const token = "EAAG-token-secreto-ção";
  const enc = encrypt(token);
  assert.notEqual(enc, token);
  assert.ok(!enc.includes(token));
  assert.equal(decrypt(enc), token);
});

test("usa IV aleatório: o mesmo token gera textos diferentes", () => {
  assert.notEqual(encrypt("abc"), encrypt("abc"));
});

test("recusa texto adulterado (GCM autentica)", () => {
  const [iv, tag, data] = encrypt("abc").split(".");
  const flipped = Buffer.from(data, "base64");
  flipped[0] ^= 1;
  assert.throws(() => decrypt([iv, tag, flipped.toString("base64")].join(".")));
});
