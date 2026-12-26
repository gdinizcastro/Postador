// API do Postador (/api/v1): quem entra, isolamento, limites, post repetido, redes de fora e suspensão.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { GET as me } from "@/app/api/v1/me/route";
import { GET as companies } from "@/app/api/v1/companies/route";
import { GET as accountsOf } from "@/app/api/v1/companies/[id]/accounts/route";
import { POST as media } from "@/app/api/v1/media/route";
import { GET as listPosts, POST as createPostRoute } from "@/app/api/v1/posts/route";
import { DELETE as cancel, GET as getPost, PATCH as patch } from "@/app/api/v1/posts/[id]/route";
import { POST as retry } from "@/app/api/v1/posts/[id]/retry/route";
import { POST as mcp } from "@/app/mcp/route";
import { setAutomationSuspended } from "@/lib/admin";
import { createApiKey, listApiKeys, revokeApiKey } from "@/lib/api/keys";
import { NotFoundError } from "@/lib/companies";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { mcpContextFor } from "@/lib/mcp/access";
import { createMcpToken } from "@/lib/mcp/tokens";
import { createPost } from "@/lib/posts";
import { closeQueue, publishQueue } from "@/lib/queue";
import { closeRateLimit, withinLimit } from "@/lib/rate-limit";
import type { Platform, PlanTier } from "@/generated/prisma/enums";
import { cleanup, seedMedia, seedWorkspace } from "./helpers";

before(() => { env.API_ENABLED = "true"; });
after(async () => {
  env.API_ENABLED = undefined;
  await cleanup();
  await closeQueue();
  closeRateLimit();
  await db.$disconnect();
});

const DAY = 86_400_000;
const tomorrow = () => new Date(Date.now() + DAY).toISOString();

async function seed(opts: { tier?: PlanTier; platforms?: Platform[] } = {}) {
  const s = await seedWorkspace({ platforms: opts.platforms ?? ["FACEBOOK", "BLUESKY"] });
  await db.workspace.update({ where: { id: s.workspace.id }, data: { tier: opts.tier ?? "PRO_AI" } });
  const { key, id } = await createApiKey(s.workspace.id, s.user.id, { name: "teste" });
  return { ...s, key, keyId: id };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Handler = (req: Request, extra: { params: Promise<any> }) => Promise<Response>;
async function call(h: Handler, key: string | null, o: { method?: string; body?: unknown; id?: string; query?: string; headers?: Record<string, string> } = {}) {
  const res = await h(new Request(`https://postador.test/api/v1/x${o.query ?? ""}`, {
    method: o.method ?? "GET",
    headers: { ...(key ? { authorization: `Bearer ${key}` } : {}), ...(o.body !== undefined ? { "content-type": "application/json" } : {}), ...o.headers },
    body: o.body !== undefined ? JSON.stringify(o.body) : undefined,
  }), { params: Promise.resolve({ id: o.id }) });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return { status: res.status, headers: res.headers, body: await res.json() as any };
}

type Seed = Awaited<ReturnType<typeof seed>>;
async function newPost(s: Seed, extra: Record<string, unknown> = {}, headers: Record<string, string> = {}, key = s.key) {
  const m = extra.media_id ? null : await seedMedia(s.workspace.id);
  const body = { company_id: s.company.id, media_id: m?.id, caption: "Oi", account_ids: [s.accounts.BLUESKY.id], scheduled_at: tomorrow(), ...extra };
  return { body, res: await call(createPostRoute, key, { method: "POST", body, headers }) };
}

test("desligada responde 404; em modo admin só entra administrador; aberta vale para todos os planos", async () => {
  const s = await seed();
  const pro = await seed({ tier: "PRO" });
  assert.equal((await call(me, s.key)).status, 200);
  assert.equal((await call(me, pro.key)).body.posts_this_month.limit, 300);
  // Só a conta sem plano fica de fora.
  const none = await seed();
  await db.workspace.update({ where: { id: none.workspace.id }, data: { plan: "INACTIVE" } });
  assert.equal((await call(me, none.key)).body.error.code, "plan_required");
  assert.equal((await call(me, null)).status, 401);
  assert.equal((await call(me, "pak_errada")).status, 401);
  const old = env.ADMIN_EMAILS;
  try {
    env.API_ENABLED = undefined;
    assert.equal((await call(me, s.key)).status, 404);
    env.API_ENABLED = "admin";
    assert.equal((await call(me, s.key)).status, 403);
    env.ADMIN_EMAILS = pro.user.email;
    assert.equal((await call(me, pro.key)).body.posts_this_month.limit, 300);
  } finally {
    env.API_ENABLED = "true";
    env.ADMIN_EMAILS = old;
  }
});

test("chave: guarda só o hash, some ao apagar e outra conta não mexe nela", async () => {
  const a = await seed();
  const b = await seed();
  const row = await db.apiKey.findUniqueOrThrow({ where: { id: a.keyId } });
  assert.ok(!JSON.stringify(row).includes(a.key));
  await assert.rejects(revokeApiKey(b.workspace.id, a.keyId), NotFoundError);
  await assert.rejects(createApiKey(a.workspace.id, a.user.id, { companyId: b.company.id }), NotFoundError);
  await revokeApiKey(a.workspace.id, a.keyId);
  assert.equal((await call(me, a.key)).status, 401);
  assert.equal((await listApiKeys(a.workspace.id)).length, 0);
});

test("chave para de valer quando quem criou perde o papel ou é suspenso", async () => {
  const s = await seed({ tier: "AGENCY" });
  await db.membership.updateMany({ where: { userId: s.user.id }, data: { role: "EDITOR" } });
  assert.equal((await call(me, s.key)).body.error.code, "forbidden");
  await db.membership.updateMany({ where: { userId: s.user.id }, data: { role: "ADMIN" } });
  assert.equal((await call(me, s.key)).status, 200);
  await db.user.update({ where: { id: s.user.id }, data: { banned: true } });
  assert.equal((await call(me, s.key)).status, 403);
});

test("cria, lê, edita e cancela um post", async () => {
  const s = await seed();
  const { res } = await newPost(s, { captions: { [s.accounts.BLUESKY.id]: "Só no Bluesky" } });
  assert.equal(res.status, 201);
  assert.equal(res.body.status, "scheduled");
  assert.deepEqual(res.body.targets.map((t: { network: string; caption: string }) => [t.network, t.caption]), [["bluesky", "Só no Bluesky"]]);
  assert.ok(await publishQueue().getJob(res.body.id));
  const id = res.body.id;
  const edit = await call(patch, s.key, { method: "PATCH", id, body: { caption: "Nova", scheduled_at: "2030-01-10T18:30" } });
  assert.equal(edit.body.caption, "Nova");
  assert.equal(edit.body.scheduled_at, "2030-01-10T21:30:00.000Z");
  assert.equal((await call(retry, s.key, { method: "POST", id })).body.error.code, "post_rejected");
  assert.equal((await call(cancel, s.key, { method: "DELETE", id })).status, 200);
  assert.equal((await call(getPost, s.key, { id })).status, 404);
  // Cancelar não devolve o uso do mês.
  assert.equal((await call(me, s.key)).body.posts_this_month.used, 1);
});

test("pedido errado é recusado: campo desconhecido, data no passado, JSON inválido", async () => {
  const s = await seed();
  assert.equal((await newPost(s, { schedule_at: tomorrow() })).res.status, 400);
  assert.match((await newPost(s, { scheduled_at: "2020-01-01T10:00" })).res.body.error.message, /passado/);
  assert.equal((await newPost(s, { account_ids: [] })).res.body.error.code, "invalid_request");
  assert.equal((await newPost(s, { media_id: "nao-existe" })).res.status, 422);
  const bad = await createPostRoute(new Request("https://postador.test/x", { method: "POST", headers: { authorization: `Bearer ${s.key}` }, body: "{" }), { params: Promise.resolve({}) });
  assert.equal(bad.status, 400);
  assert.equal(await db.post.count({ where: { companyId: s.company.id } }), 0);
  // Pedido recusado não gasta o limite do mês.
  assert.equal((await call(me, s.key)).body.posts_this_month.used, 0);
});

test("Idempotency-Key: repetir devolve o mesmo post, inclusive em paralelo", async () => {
  const s = await seed();
  const h = { "idempotency-key": "pedido-1" };
  const first = await newPost(s, {}, h);
  const again = await call(createPostRoute, s.key, { method: "POST", body: first.body, headers: h });
  assert.equal(again.status, 200);
  assert.equal(again.body.id, first.res.body.id);
  assert.equal((await call(createPostRoute, s.key, { method: "POST", body: { ...first.body, caption: "Outra" }, headers: h })).body.error.code, "idempotency_conflict");
  const h2 = { "idempotency-key": "pedido-2" };
  await Promise.all([1, 2, 3, 4].map(() => call(createPostRoute, s.key, { method: "POST", body: first.body, headers: h2 })));
  assert.equal(await db.post.count({ where: { companyId: s.company.id } }), 2);
  // Post cancelado: o mesmo pedido não o recria.
  await call(cancel, s.key, { method: "DELETE", id: first.res.body.id });
  assert.equal((await call(createPostRoute, s.key, { method: "POST", body: first.body, headers: h })).body.error.code, "post_canceled");
  // Falha não prende a chave: corrigindo o problema, o mesmo pedido funciona.
  const h3 = { "idempotency-key": "pedido-3" };
  const bad = { ...first.body, media_id: "nao-existe" };
  assert.equal((await call(createPostRoute, s.key, { method: "POST", body: bad, headers: h3 })).status, 422);
  assert.equal((await call(createPostRoute, s.key, { method: "POST", body: first.body, headers: h3 })).status, 201);
});

test("limite do mês vale mesmo com pedidos em paralelo", async () => {
  const s = await seed();
  await db.workspace.update({ where: { id: s.workspace.id }, data: { plan: "TRIAL", trialEndsAt: new Date(Date.now() + DAY), aiTrialEndsAt: new Date(Date.now() + DAY) } });
  await db.apiPost.createMany({ data: Array.from({ length: 28 }, () => ({ workspaceId: s.workspace.id })) });
  const m = await seedMedia(s.workspace.id);
  const r = await Promise.all([1, 2, 3, 4, 5].map(() => newPost(s, { media_id: m.id })));
  assert.ok(r.filter((x) => x.res.status === 201).length <= 2);
  assert.ok(r.some((x) => x.res.body.error?.code === "monthly_limit"));
  assert.ok((await db.apiPost.count({ where: { workspaceId: s.workspace.id } })) <= 30);
});

test("isolamento: outra conta e chave de uma empresa só não veem nem alteram", async () => {
  const s = await seed();
  const other = await seed();
  const second = await db.company.create({ data: { name: "Segunda", workspaceId: s.workspace.id } });
  const scoped = (await createApiKey(s.workspace.id, s.user.id, { companyId: second.id })).key;
  const { res } = await newPost(s);
  for (const key of [other.key, scoped]) {
    assert.equal((await call(getPost, key, { id: res.body.id })).status, 404);
    assert.equal((await call(patch, key, { method: "PATCH", id: res.body.id, body: { caption: "x" } })).status, 404);
    assert.equal((await call(cancel, key, { method: "DELETE", id: res.body.id })).status, 404);
    assert.equal((await call(accountsOf, key, { id: s.company.id })).status, 404);
    assert.equal((await newPost(s, {}, {}, key)).res.status, 404);
    assert.equal((await call(listPosts, key, { query: `?company_id=${s.company.id}` })).body.data.length, 0);
    assert.equal((await call(listPosts, key, { query: `?cursor=${res.body.id}` })).status, 400);
  }
  assert.deepEqual((await call(companies, scoped)).body.data.map((c: { id: string }) => c.id), [second.id]);
});

test("chave só de leitura não altera nada", async () => {
  const s = await seed();
  const ro = (await createApiKey(s.workspace.id, s.user.id, { readOnly: true })).key;
  assert.equal((await call(companies, ro)).status, 200);
  assert.equal((await newPost(s, {}, {}, ro)).res.body.error.code, "read_only");
  assert.equal((await call(media, ro, { method: "POST", body: { url: "https://x.com/a.jpg" } })).body.error.code, "read_only");
});

test("YouTube e X ficam de fora: não listam, não publicam e o post misto só muda pelo painel", async () => {
  const s = await seed({ platforms: ["BLUESKY", "YOUTUBE", "X"] });
  assert.deepEqual((await call(accountsOf, s.key, { id: s.company.id })).body.data.map((a: { network: string }) => a.network), ["bluesky"]);
  for (const p of ["YOUTUBE", "X"] as const)
    assert.equal((await newPost(s, { account_ids: [s.accounts.BLUESKY.id, s.accounts[p].id] })).res.body.error.code, "network_unavailable");
  const m = await seedMedia(s.workspace.id, "VIDEO");
  const make = (accountIds: string[]) => createPost(s.workspace.id, { companyId: s.company.id, createdById: s.user.id, caption: "Oi", mediaId: m.id, scheduledAt: new Date(Date.now() + DAY), accountIds });
  const mixed = await make([s.accounts.BLUESKY.id, s.accounts.YOUTUBE.id]);
  const onlyYt = await make([s.accounts.YOUTUBE.id]);
  assert.equal((await call(getPost, s.key, { id: onlyYt.id })).status, 404);
  assert.deepEqual((await call(getPost, s.key, { id: mixed.id })).body.targets.map((t: { network: string }) => t.network), ["bluesky"]);
  assert.equal((await call(cancel, s.key, { method: "DELETE", id: mixed.id })).body.error.code, "network_unavailable");
  assert.equal((await call(listPosts, s.key)).body.data.length, 1);
});

test("lista em páginas, sem repetir nem pular", async () => {
  const s = await seed();
  const m = await seedMedia(s.workspace.id);
  const when = tomorrow();
  for (let i = 0; i < 5; i++) await newPost(s, { media_id: m.id, scheduled_at: when });
  const seen: string[] = [];
  let cursor = "";
  do {
    const r = await call(listPosts, s.key, { query: `?limit=2&status=scheduled${cursor && `&cursor=${cursor}`}` });
    seen.push(...r.body.data.map((p: { id: string }) => p.id));
    cursor = r.body.next_cursor ?? "";
  } while (cursor);
  assert.equal(new Set(seen).size, 5);
  assert.equal(seen.length, 5);
  assert.equal((await call(listPosts, s.key, { query: "?status=errado" })).status, 400);
});

test("mídia: arquivo no corpo entra; tipo errado e link interno não", async () => {
  const s = await seed();
  const send = (type: string) => media(new Request("https://postador.test/x", { method: "POST", headers: { authorization: `Bearer ${s.key}`, "content-type": type }, body: new Uint8Array(100) }), { params: Promise.resolve({}) });
  const ok = await send("image/jpeg");
  assert.equal(ok.status, 201);
  assert.equal((await ok.json()).type, "image");
  assert.equal((await send("application/pdf")).status, 415);
  assert.equal((await call(media, s.key, { method: "POST", body: { url: "http://127.0.0.1/a.jpg" } })).status, 422);
  assert.equal((await call(media, s.key, { method: "POST", body: { url: "https://nao-existe.invalid/a.jpg" } })).body.error.code, "download_failed");
});

test("suspender bloqueia API e MCP, e liberar devolve", async () => {
  const s = await seed();
  await setAutomationSuspended(s.user.id, s.workspace.id, true);
  assert.equal((await call(me, s.key)).body.error.code, "suspended");
  assert.equal((await mcpContextFor(s.user.id))?.allowed, false);
  await setAutomationSuspended(s.user.id, s.workspace.id, false);
  assert.equal((await call(me, s.key)).status, 200);
  assert.equal((await mcpContextFor(s.user.id))?.allowed, true);
  await db.adminLog.deleteMany({ where: { adminId: s.user.id } });
});

test("limite por minuto: API e MCP respondem 429", async () => {
  const s = await seed();
  const { token } = await createMcpToken(s.user.id, s.workspace.id, "t");
  for (let i = 0; i < 60; i++) { await withinLimit(`api:${s.workspace.id}`, 60, 60); await withinLimit(`mcp:${s.workspace.id}`, 60, 60); }
  const r = await call(me, s.key);
  assert.equal(r.status, 429);
  assert.equal(r.headers.get("retry-after"), "60");
  const m = await mcp(new Request("https://postador.test/mcp", { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: "{}" }));
  assert.equal(m.status, 429);
});
