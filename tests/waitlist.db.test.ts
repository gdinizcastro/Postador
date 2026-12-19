// Lista de espera do site em inglês (/en). Brevo mockado (nada sai para a internet). Precisa de PostgreSQL.
import assert from "node:assert/strict";
import { after, afterEach, beforeEach, test } from "node:test";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { joinWaitlist, waitlistCsv, waitlistSummary } from "@/lib/waitlist";
import { mockFetch, restoreFetch } from "./helpers";

const DOMAIN = "@lista-espera.test";
const sent: { subject: string; replyTo?: { email: string } }[] = [];

const clean = () => db.waitlistEntry.deleteMany({ where: { email: { endsWith: DOMAIN } } });

beforeEach(async () => {
  await clean();
  sent.length = 0;
  env.BREVO_API_KEY = "brevo-teste";
  mockFetch([[/api\.brevo\.com/, (_u, init) => { sent.push(JSON.parse(String(init?.body))); return new Response("{}", { status: 201 }); }]]);
});
afterEach(restoreFetch);
after(async () => { await clean(); await db.$disconnect(); });

test("inscreve, normaliza o e-mail, filtra redes e avisa o contato só na primeira vez", async () => {
  const r = await joinWaitlist({
    email: "  Jane" + DOMAIN.toUpperCase() + " ", name: "Jane", country: "United States", businessType: "agency", brands: "6-15",
    networks: ["INSTAGRAM", "TIKTOK", "INSTAGRAM", "MYSPACE"], message: "Can't wait", source: "linkedin",
  });
  assert.deepEqual(r, { ok: true, isNew: true });
  const e = await db.waitlistEntry.findUniqueOrThrow({ where: { email: "jane" + DOMAIN } });
  assert.deepEqual(e.networks, ["INSTAGRAM", "TIKTOK"]);
  assert.equal(e.businessType, "agency");
  assert.equal(sent.length, 1);
  assert.match(sent[0].subject, /Lista de espera EN/);
  assert.equal(sent[0].replyTo?.email, "jane" + DOMAIN);

  const again = await joinWaitlist({ email: "jane" + DOMAIN, country: "Canada" });
  assert.deepEqual(again, { ok: true, isNew: false });
  assert.equal((await db.waitlistEntry.findUniqueOrThrow({ where: { email: "jane" + DOMAIN } })).country, "Canada");
  assert.equal(sent.length, 1, "não avisa de novo quem já estava na lista");
});

test("recusa e-mail inválido e ignora opções desconhecidas", async () => {
  const bad = await joinWaitlist({ email: "not-an-email" });
  assert.equal(bad.ok, false);
  const r = await joinWaitlist({ email: "bob" + DOMAIN, businessType: "pirate" as never, brands: "999" as never });
  assert.equal(r.ok, true);
  const e = await db.waitlistEntry.findUniqueOrThrow({ where: { email: "bob" + DOMAIN } });
  assert.equal(e.businessType, null);
  assert.equal(e.brands, null);
});

test("salva mesmo se o aviso por e-mail falhar", async () => {
  restoreFetch();
  mockFetch([[/api\.brevo\.com/, () => new Response("erro", { status: 500 })]]);
  const r = await joinWaitlist({ email: "carol" + DOMAIN });
  assert.equal(r.ok, true);
  assert.ok(await db.waitlistEntry.findUnique({ where: { email: "carol" + DOMAIN } }));
});

test("resumo e CSV (com proteção contra fórmulas)", async () => {
  await joinWaitlist({ email: "a" + DOMAIN, country: "UK", networks: ["YOUTUBE"] });
  await joinWaitlist({ email: "b" + DOMAIN, country: "UK", name: "=HYPERLINK(\"x\")", message: "hi, \"there\"" });
  const s = await waitlistSummary();
  assert.ok(s.total >= 2);
  assert.ok(s.countries.some(([c, n]) => c === "UK" && n >= 2));
  const csv = await waitlistCsv();
  assert.match(csv, /^createdAt,email,name,country/);
  assert.ok(csv.includes(`"'=HYPERLINK(""x"")"`));
  assert.ok(csv.includes(`"hi, ""there"""`));
});
