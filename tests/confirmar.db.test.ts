// Posts do TikTok pedidos pela API ou pelo MCP: só saem depois da confirmação da pessoa no painel.
import assert from "node:assert/strict";
import { after, afterEach, test } from "node:test";
import { confirmTarget, type ConfirmInput } from "@/lib/confirmations";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { createApiKey } from "@/lib/api/keys";
import { buildMcpServer } from "@/lib/mcp/server";
import { createPost, PostError, retryPost, updatePostCaption } from "@/lib/posts";
import { closeQueue, publishQueue } from "@/lib/queue";
import { closeRateLimit } from "@/lib/rate-limit";
import { CONFIRM_HELD_MESSAGE, processPost } from "@/worker/process-post";
import { POST as createPostRoute } from "@/app/api/v1/posts/route";
import { cleanup, happyRoutes, mockFetch, restoreFetch, seedMedia, seedWorkspace } from "./helpers";

afterEach(restoreFetch);
after(async () => {
  await cleanup();
  await closeQueue();
  closeRateLimit();
  await db.$disconnect();
});

const HOUR = 3_600_000;
const ok = (over: Partial<ConfirmInput> = {}): ConfirmInput => ({ caption: "Oi", privacy: "PUBLIC_TO_EVERYONE", tiktok: { allowComment: true }, ...over });

async function setup(when = new Date(Date.now() + HOUR), networks: ("TIKTOK" | "FACEBOOK")[] = ["TIKTOK", "FACEBOOK"]) {
  const s = await seedWorkspace({ platforms: ["TIKTOK", "FACEBOOK"] });
  const media = await seedMedia(s.workspace.id);
  const post = await createPost(s.workspace.id, {
    companyId: s.company.id, createdById: s.user.id, caption: "Oi", mediaId: media.id, scheduledAt: when,
    accountIds: networks.map((n) => s.accounts[n].id), confirmTikTok: true,
  });
  const target = (n: "TIKTOK" | "FACEBOOK" = "TIKTOK") => db.postTarget.findFirstOrThrow({ where: { postId: post.id, socialAccountId: s.accounts[n].id } });
  const row = () => db.post.findUniqueOrThrow({ where: { id: post.id } });
  return { ...s, post, target, row, mine: { workspaceId: s.workspace.id } };
}

test("só o TikTok espera a confirmação; confirmado antes da hora, sai na hora com as escolhas da pessoa", async () => {
  const s = await setup();
  assert.equal((await s.target("FACEBOOK")).needsConfirmation, false);
  const t = await s.target();
  assert.equal(t.needsConfirmation, true);
  const r = await confirmTarget(s.mine, t.id, ok({ caption: "Só TikTok" }));
  assert.equal(r.result, "scheduled");
  assert.equal((await s.row()).scheduledAt.getTime(), s.post.scheduledAt.getTime());
  const done = await s.target();
  assert.equal(done.captionOverride, "Só TikTok");
  assert.deepEqual(done.options, { tiktokPrivacy: "PUBLIC_TO_EVERYONE", tiktok: { allowComment: true } });
  let sent = "";
  mockFetch([[/publish\/content\/init/, (_u, init) => { sent = String(init?.body); return { data: { publish_id: "pub1" }, error: { code: "ok" } }; }], ...happyRoutes()]);
  await processPost(s.post.id, { lastAttempt: false });
  assert.equal((await s.row()).status, "DONE");
  assert.match(sent, /"privacy_level":"PUBLIC_TO_EVERYONE"/);
  assert.match(sent, /Só TikTok/);
  await assert.rejects(confirmTarget(s.mine, t.id, ok()), PostError);
});

test("sem confirmação na hora: o TikTok fica retido, as outras redes saem e tentar de novo não fura a regra", async () => {
  const s = await setup();
  const calls = mockFetch(happyRoutes());
  await assert.rejects(processPost(s.post.id, { lastAttempt: false }));
  assert.equal((await s.target("FACEBOOK")).status, "PUBLISHED");
  const held = await s.target();
  assert.deepEqual([held.status, held.error, held.attempts], ["FAILED", CONFIRM_HELD_MESSAGE, 0]);
  assert.equal((await s.row()).status, "PARTIAL");
  assert.ok(!calls.some((c) => c.url.includes("tiktok")));
  await assert.rejects(retryPost(s.workspace.id, s.post.id), /confirmado/);
  await assert.rejects(retryPost(s.workspace.id, s.post.id, held.id), /confirmado/);
  // Confirmado depois da hora: sai agora, sem repetir o Facebook.
  assert.equal((await confirmTarget(s.mine, held.id, ok())).result, "now");
  assert.ok(await publishQueue().getJob(s.post.id));
  const again = mockFetch(happyRoutes());
  await processPost(s.post.id, { lastAttempt: false });
  assert.equal((await s.row()).status, "DONE");
  assert.ok(!again.some((c) => c.url.includes("facebook")));
});

test("post só do TikTok sem confirmação fica retido sem chamar a rede", async () => {
  const s = await setup(new Date(), ["TIKTOK"]);
  const calls = mockFetch(happyRoutes());
  await processPost(s.post.id, { lastAttempt: false });
  assert.equal((await s.row()).status, "FAILED");
  assert.ok(!calls.some((c) => c.url.includes("tiktok")));
});

test("tentar de novo refaz a outra rede e deixa o TikTok esperando; confirmar com data nova mantém a data", async () => {
  const s = await setup();
  await db.postTarget.updateMany({ where: { postId: s.post.id }, data: { status: "FAILED", error: "x" } });
  await db.post.update({ where: { id: s.post.id }, data: { status: "FAILED" } });
  const when = new Date(Date.now() + 2 * HOUR);
  await retryPost(s.workspace.id, s.post.id, undefined, when);
  assert.equal((await s.target("FACEBOOK")).status, "PENDING");
  const t = await s.target();
  assert.deepEqual([t.status, t.needsConfirmation], ["FAILED", true]);
  assert.equal((await confirmTarget(s.mine, t.id, ok())).result, "scheduled");
  const after = await s.target();
  assert.deepEqual([after.status, after.error], ["PENDING", null]);
  assert.equal((await s.row()).scheduledAt.getTime(), when.getTime());
});

test("recusa escolha inválida, texto longo e quem é de outra conta", async () => {
  const s = await setup();
  const other = await seedWorkspace();
  const id = (await s.target()).id;
  await assert.rejects(confirmTarget({ workspaceId: other.workspace.id }, id, ok()), PostError);
  await assert.rejects(confirmTarget(s.mine, id, ok({ privacy: "" })), /quem pode ver/);
  await assert.rejects(confirmTarget(s.mine, id, ok({ privacy: "SELF_ONLY", tiktok: { brandedContent: true } })), /privado/);
  await assert.rejects(confirmTarget(s.mine, id, ok({ caption: "x".repeat(4001) })), /4\.000/);
  assert.equal((await s.target()).needsConfirmation, true);
});

test("legenda trocada pela automação pede nova confirmação; trocada no painel, não", async () => {
  const s = await setup();
  const id = (await s.target()).id;
  await confirmTarget(s.mine, id, ok());
  await updatePostCaption(s.workspace.id, s.post.id, "Do painel");
  assert.equal((await s.target()).needsConfirmation, false);
  await updatePostCaption(s.workspace.id, s.post.id, "Da automação", undefined, true);
  assert.equal((await s.target()).needsConfirmation, true);
  assert.equal((await s.target("FACEBOOK")).needsConfirmation, false);
});

test("com aprovação do cliente: confirmar não fura a aprovação e texto novo pede de novo", async () => {
  const s = await setup();
  await db.approver.create({ data: { companyId: s.company.id, name: "Cliente", email: "cliente@posts.teste.local" } });
  await db.post.update({ where: { id: s.post.id }, data: { approvalStatus: "APPROVED", status: "FAILED", scheduledAt: new Date(Date.now() - HOUR) } });
  await db.postTarget.updateMany({ where: { postId: s.post.id }, data: { status: "FAILED", error: CONFIRM_HELD_MESSAGE } });
  mockFetch([]);
  assert.equal((await confirmTarget(s.mine, (await s.target()).id, ok({ caption: "Outro texto" }))).result, "approval");
  assert.equal((await s.row()).approvalStatus, "PENDING");
  const t = await s.target();
  assert.equal(t.status, "FAILED");
  assert.match(t.error!, /cliente não aprovou/);
});

test("API e MCP criam o post esperando confirmação e devolvem o link", async () => {
  const s = await seedWorkspace({ platforms: ["TIKTOK"] });
  await db.workspace.update({ where: { id: s.workspace.id }, data: { tier: "PRO_AI" } });
  env.API_ENABLED = "true";
  try {
    const { key } = await createApiKey(s.workspace.id, s.user.id, { name: "t" });
    const m = await seedMedia(s.workspace.id);
    const res = await createPostRoute(new Request("https://postador.test/api/v1/posts", {
      method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ company_id: s.company.id, media_id: m.id, caption: "Oi", account_ids: [s.accounts.TIKTOK.id], scheduled_at: new Date(Date.now() + HOUR).toISOString() }),
    }), { params: Promise.resolve({}) });
    const body = await res.json();
    assert.equal(res.status, 201);
    assert.ok(body.confirm_url.endsWith(`/app/confirmar?post=${body.id}`));
    assert.equal(body.targets[0].status, "awaiting_confirmation");
  } finally {
    env.API_ENABLED = undefined;
  }
  const server = buildMcpServer({ userId: s.user.id, workspaceId: s.workspace.id, allowed: true });
  type Handler = (a: Record<string, unknown>) => Promise<{ content: { text: string }[] }>;
  const agendar = (server as unknown as { _registeredTools: Record<string, { handler: Handler }> })._registeredTools.agendar_publicacao.handler;
  const media = await seedMedia(s.workspace.id);
  const out = JSON.parse((await agendar({ empresa_id: s.company.id, midia_id: media.id, legenda: "Oi", contas: [s.accounts.TIKTOK.id], data_hora: "2030-01-10T18:30" })).content[0].text);
  assert.ok(out.confirmar_tiktok.endsWith(`/app/confirmar?post=${out.id}`));
  assert.equal(out.redes[0].status, "AGUARDANDO_CONFIRMACAO");
  // A empresa filtra: quem não vê a empresa não confirma.
  const t = await db.postTarget.findFirstOrThrow({ where: { postId: out.id } });
  await assert.rejects(confirmTarget({ workspaceId: s.workspace.id, id: { in: [] } }, t.id, ok()), PostError);
});
