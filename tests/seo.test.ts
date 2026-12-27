import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import sitemap from "@/app/sitemap";
import { GUIDES } from "@/components/site/guides";
import { TIER_ORDER, TIERS } from "@/lib/plans";
import { HOME_TITLE } from "@/lib/seo";
import { breadcrumbLd, siteGraph, softwareLd } from "@/lib/structured-data";

const SITE = path.resolve("src/app/(pt)/(site)");

test("título da home usa a palavra que o cliente busca e termina com a marca", () => {
  assert.match(HOME_TITLE, /^Agendador de posts/);
  assert.match(HOME_TITLE, /Postador\.site$/);
});

test("cada guia tem página e está no sitemap", () => {
  const urls = sitemap().map((p) => p.url);
  for (const g of GUIDES) {
    assert.ok(fs.existsSync(path.join(SITE, g.path, "page.tsx")), g.path);
    assert.ok(urls.includes(`https://postador.site${g.path}`), g.path);
  }
  assert.ok(urls.includes("https://postador.site/sobre"));
  assert.equal(new Set(urls).size, urls.length);
});

test("dados estruturados: preços iguais aos planos e nenhuma nota inventada", () => {
  const offers = softwareLd().offers;
  assert.deepEqual(offers.map((o) => Number(o.price)), [0, ...TIER_ORDER.map((t) => TIERS[t].priceBRL)]);
  assert.doesNotMatch(JSON.stringify(siteGraph()), /aggregateRating|"review"/);
});

test("navegação começa no início e numera as posições", () => {
  const items = breadcrumbLd([{ name: "Planos", path: "/precos" }]).itemListElement;
  assert.deepEqual(items.map((i) => [i.position, i.item]), [[1, "https://postador.site"], [2, "https://postador.site/precos"]]);
});
