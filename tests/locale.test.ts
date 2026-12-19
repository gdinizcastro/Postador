// Redirecionamento automático da home para /en (sem banco).
import assert from "node:assert/strict";
import { test } from "node:test";
import { acceptedLanguages, homeRedirect, isBot } from "@/lib/locale";

const CHROME = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const GOOGLEBOT = "Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";

test("lê o Accept-Language em ordem de preferência", () => {
  assert.deepEqual(acceptedLanguages("en-US,en;q=0.9,pt-BR;q=0.8"), ["en-us", "en", "pt-br"]);
  assert.deepEqual(acceptedLanguages("fr;q=0.5, de"), ["de", "fr"]);
  assert.deepEqual(acceptedLanguages("pt;q=0, en"), ["en"]);
  assert.deepEqual(acceptedLanguages(""), []);
});

test("navegador em outro idioma vai para /en; português (em qualquer posição) fica", () => {
  assert.equal(homeRedirect({ userAgent: CHROME, acceptLanguage: "en-US,en;q=0.9" }), "en");
  assert.equal(homeRedirect({ userAgent: CHROME, acceptLanguage: "es-ES,es;q=0.9" }), "en");
  assert.equal(homeRedirect({ userAgent: CHROME, acceptLanguage: "pt-BR,pt;q=0.9,en;q=0.8" }), null);
  assert.equal(homeRedirect({ userAgent: CHROME, acceptLanguage: "en-US,en;q=0.9,pt-BR;q=0.8" }), null);
  assert.equal(homeRedirect({ userAgent: CHROME, acceptLanguage: "pt-PT" }), null);
  assert.equal(homeRedirect({ userAgent: CHROME, acceptLanguage: null }), null);
});

test("robôs nunca são redirecionados (Google indexa a home em português)", () => {
  assert.ok(isBot(GOOGLEBOT));
  assert.ok(isBot("facebookexternalhit/1.1"));
  assert.ok(isBot(""));
  assert.ok(!isBot(CHROME));
  assert.equal(homeRedirect({ userAgent: GOOGLEBOT, acceptLanguage: "en-US" }), null);
});

test("a escolha no seletor de idioma vale mais que o navegador", () => {
  assert.equal(homeRedirect({ userAgent: CHROME, acceptLanguage: "en-US", cookie: "pt" }), null);
  assert.equal(homeRedirect({ userAgent: CHROME, acceptLanguage: "pt-BR", cookie: "en" }), "en");
  assert.equal(homeRedirect({ userAgent: CHROME, acceptLanguage: "en-US", cookie: "xx" }), "en");
});
