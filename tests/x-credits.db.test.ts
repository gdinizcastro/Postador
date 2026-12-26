// Créditos do X: custo por post, débito ao publicar, compra por Pix, recarga no cartão e painel admin.
// APIs do X e do Mercado Pago mockadas. Precisa de PostgreSQL e Redis.
import assert from "node:assert/strict";
import { after, afterEach, test } from "node:test";
import { POST as webhook } from "@/app/api/webhooks/mercadopago/route";
import { adjustXCredits, AdminError } from "@/lib/admin";
import { BillingError } from "@/lib/billing";
import { db } from "@/lib/db";
import { createPixCharge, createXCreditsPix, refreshPixPayment } from "@/lib/pix";
import { cancelPost, createPost, updatePostCaption } from "@/lib/posts";
import { closeQueue } from "@/lib/queue";
import { chargeXPost, parsePacks, resyncXRecharges, startXRecharge, xCreditBalance, XCreditError, xCreditStats } from "@/lib/x-credits";
import { xPostCredits } from "@/lib/x-credits-shared";
import { processPost } from "@/worker/process-post";
import { apiError, cleanup, happyRoutes, mockFetch, restoreFetch, seedMedia, seedWorkspace } from "./helpers";

afterEach(restoreFetch);
after(async () => {
  await cleanup();
  await closeQueue();
  await db.$disconnect();
});

const credits = async (id: string) => (await db.workspace.findUniqueOrThrow({ where: { id } })).xCredits;
let seq = 0;
const uid = () => `${Date.now()}${++seq}`;

async function seedPost(opts: { xCredits?: number; caption?: string; when?: Date } = {}) {
  const s = await seedWorkspace({ platforms: ["X"], xCredits: opts.xCredits });
  const media = await seedMedia(s.workspace.id);
  const make = async (caption = opts.caption ?? "Promoção de hoje") => createPost(s.workspace.id, {
    companyId: s.company.id, createdById: s.user.id, caption, mediaId: (await seedMedia(s.workspace.id)).id,
    scheduledAt: opts.when ?? new Date(Date.now() + 3600_000), accountIds: [s.accounts.X.id],
  });
  return { ...s, media, make };
}

test("custo: 10 créditos no post comum e 100 com link, com ou sem https", () => {
  assert.equal(xPostCredits("Bom dia! R$ 2.50, venha"), 10);
  assert.equal(xPostCredits("fale em contato@loja.com.br"), 10);
  assert.equal(xPostCredits("Veja https://loja.com.br/promo"), 100);
  assert.equal(xPostCredits("Veja loja.com.br"), 100);
});

test("publicar no X desconta os créditos e aparece no extrato", async () => {
  const s = await seedPost({ xCredits: 150 });
  const common = await s.make();
  const link = await s.make("Compre em loja.com.br");
  assert.deepEqual(await xCreditBalance(s.workspace.id), { balance: 150, reserved: 110, available: 40 });
  mockFetch(happyRoutes());
  await processPost(common.id, { lastAttempt: true });
  assert.equal(await credits(s.workspace.id), 140);
  await processPost(link.id, { lastAttempt: true });
  assert.equal(await credits(s.workspace.id), 40);
  const entries = await db.xCreditEntry.findMany({ where: { workspaceId: s.workspace.id }, orderBy: { delta: "asc" } });
  assert.deepEqual(entries.map((e) => [e.kind, e.delta]), [["POST", -100], ["POST", -10]]);
});

test("não agenda sem créditos livres; cancelar libera a reserva; colocar link na legenda confere o saldo", async () => {
  const s = await seedPost({ xCredits: 15 });
  const post = await s.make();
  await assert.rejects(s.make(), XCreditError);
  await assert.rejects(updatePostCaption(s.workspace.id, post.id, "Agora com loja.com.br"), XCreditError);
  await updatePostCaption(s.workspace.id, post.id, "Outro texto");
  await cancelPost(s.workspace.id, post.id);
  assert.equal(await credits(s.workspace.id), 15);
  await s.make();
});

test("falha no X devolve os créditos; sem saldo na hora, vira erro sem chamar o X", async () => {
  const s = await seedPost({ xCredits: 10 });
  const post = await s.make();
  mockFetch([[/api\.x\.com\/2\/media\/upload$/, () => ({ data: { id: "m" } })], [/api\.x\.com\/2\/tweets/, () => apiError("instável", 500)]]);
  await assert.rejects(processPost(post.id, { lastAttempt: false }));
  assert.equal(await credits(s.workspace.id), 10);
  assert.equal(await db.xCreditEntry.count({ where: { workspaceId: s.workspace.id } }), 0);

  await db.workspace.update({ where: { id: s.workspace.id }, data: { xCredits: 9 } });
  const calls = mockFetch(happyRoutes());
  await assert.rejects(processPost(post.id, { lastAttempt: false }));
  const t = await db.postTarget.findFirstOrThrow({ where: { postId: post.id } });
  assert.equal(t.status, "FAILED");
  assert.match(t.error!, /Créditos do X insuficientes/);
  assert.equal(calls.length, 0);
  assert.equal(await credits(s.workspace.id), 9);
});

test("débito: repetir o mesmo destino não cobra duas vezes e disputa simultânea não deixa o saldo negativo", async () => {
  const { workspace } = await seedWorkspace({ platforms: [], xCredits: 25 });
  const id = uid();
  await chargeXPost(workspace.id, id, "texto");
  await chargeXPost(workspace.id, id, "texto");
  assert.equal(await credits(workspace.id), 15);
  const r = await Promise.allSettled([1, 2, 3].map(() => chargeXPost(workspace.id, uid(), "texto")));
  assert.equal(r.filter((x) => x.status === "fulfilled").length, 1);
  assert.equal(await credits(workspace.id), 5);
});

test("Pix: comprar 2 pacotes coloca 2.000 créditos uma vez e não mexe no plano", async () => {
  const { workspace, user } = await seedWorkspace({ plan: "TRIAL", platforms: [], xCredits: 0 });
  let amount = 0;
  let created: Record<string, unknown> = {};
  mockFetch([
    [/\/v1\/payments$/, (_u, init) => {
      const body = JSON.parse(String(init?.body));
      amount = body.transaction_amount;
      created = { id: uid(), status: "pending", external_reference: body.external_reference, point_of_interaction: { transaction_data: { qr_code: "PIX", qr_code_base64: "iVBORw0KGgo=" } } };
      return created;
    }],
    [/\/v1\/payments\/\d+$/, () => ({ ...created, status: "approved" })],
  ]);
  const pix = await createXCreditsPix(workspace.id, user, 2);
  assert.equal(amount, 50);
  const plan = await createPixCharge(workspace.id, user);
  assert.notEqual(plan.id, pix.id, "a cobrança do plano não reaproveita a dos créditos");
  created = { ...created, id: pix.externalId, external_reference: `pix:${pix.id}` };
  await Promise.all([refreshPixPayment(pix.id), refreshPixPayment(pix.id)]);
  assert.equal(await credits(workspace.id), 2000);
  const w = await db.workspace.findUniqueOrThrow({ where: { id: workspace.id } });
  assert.equal(w.plan, "TRIAL");
  assert.equal(w.pixPaidUntil, null);
});

test("compra: quantidade inválida e conta sem plano são recusadas", async () => {
  for (const v of ["0", "11", "1.5", "abc", null]) assert.throws(() => parsePacks(v), BillingError);
  const { workspace, user } = await seedWorkspace({ plan: "INACTIVE", platforms: [] });
  await assert.rejects(createXCreditsPix(workspace.id, user, 1), BillingError);
  await assert.rejects(startXRecharge(workspace.id, user.email, "tok", 1), BillingError);
});

test("recarga mensal: credita a cada cobrança aprovada, uma vez, sem tocar na assinatura do plano", async () => {
  const { workspace, user } = await seedWorkspace({ plan: "PRO", platforms: [], xCredits: 0 });
  const preId = `x${uid()}`;
  const pre = { id: preId, status: "authorized", external_reference: `xcred:${workspace.id}`, next_payment_date: "2027-01-23T12:00:00.000Z" };
  const inv1 = { id: uid(), preapproval_id: preId, status: "processed", payment: { id: 1, status: "approved" } };
  const inv2 = { id: uid(), preapproval_id: preId, status: "recycling", payment: { id: 2, status: "rejected" } };
  let body: { auto_recurring?: { transaction_amount?: number } } = {};
  mockFetch([
    [/\/preapproval$/, (_u, init) => { body = JSON.parse(String(init?.body)); return pre; }],
    [/\/preapproval\//, (_u, init) => { if (init?.method === "PUT") pre.status = "cancelled"; return pre; }],
    [/\/authorized_payments\/search/, () => ({ results: [inv1, inv2] })],
    [new RegExp(`/authorized_payments/${inv1.id}$`), () => inv1],
    [new RegExp(`/authorized_payments/${inv2.id}$`), () => inv2],
  ]);
  await startXRecharge(workspace.id, user.email, "tok", 1);
  assert.equal(body.auto_recurring?.transaction_amount, 25);
  assert.equal(await credits(workspace.id), 0, "só credita com a cobrança paga");
  await assert.rejects(startXRecharge(workspace.id, user.email, "tok", 1), BillingError);

  const notify = (type: string, id: string) => webhook(new Request(`https://x.test/api/webhooks/mercadopago?data.id=${id}`, { method: "POST", body: JSON.stringify({ type }) }));
  assert.equal((await notify("subscription_preapproval", preId)).status, 200);
  for (const id of [inv1.id, inv1.id, inv2.id]) assert.equal((await notify("subscription_authorized_payment", id)).status, 200);
  await resyncXRecharges();
  assert.equal(await credits(workspace.id), 1000);
  assert.equal(await db.subscription.count({ where: { workspaceId: workspace.id } }), 0);

  // Foi para o Grátis (que não usa o X): a recarga é cancelada, os créditos ficam.
  await db.workspace.update({ where: { id: workspace.id }, data: { plan: "FREE" } });
  await resyncXRecharges();
  assert.equal((await db.xCreditSubscription.findUniqueOrThrow({ where: { workspaceId: workspace.id } })).status, "CANCELLED");
  assert.equal(await credits(workspace.id), 1000);
});

test("painel admin: adiciona, remove sem passar do saldo, registra e mostra o uso", async () => {
  const { workspace, user } = await seedWorkspace({ platforms: [], xCredits: 0 });
  await adjustXCredits(user.id, workspace.id, 500, "cortesia");
  await adjustXCredits(user.id, workspace.id, -200);
  await assert.rejects(adjustXCredits(user.id, workspace.id, -301), AdminError);
  await assert.rejects(adjustXCredits(user.id, workspace.id, Number.NaN), AdminError);
  await chargeXPost(workspace.id, uid(), "veja loja.com.br");
  assert.equal(await credits(workspace.id), 200);
  assert.equal(await db.adminLog.count({ where: { targetId: workspace.id } }), 2);
  const row = (await xCreditStats()).accounts.find((a) => a.id === workspace.id);
  assert.deepEqual([row?.balance, row?.used, row?.posts, row?.links, row?.owner?.email], [200, 100, 0, 1, user.email]);
});
