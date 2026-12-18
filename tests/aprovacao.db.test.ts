// Aprovação dos posts pelo cliente (plano Agência): pedido, decisão, post retido e lembretes.
// Precisa de PostgreSQL e Redis (a criação do post agenda o job na fila).
import assert from "node:assert/strict";
import { after, afterEach, test } from "node:test";
import { addApprover, APPROVAL_HELD_MESSAGE, ApprovalError, decideApproval, findApproval, removeApprover, sendApprovalReminders, setApprovalEnabled } from "@/lib/approvals";
import { db } from "@/lib/db";
import { createPost, PostError, retryPost, updatePostCaption } from "@/lib/posts";
import { closeQueue, publishQueue } from "@/lib/queue";
import { processPost } from "@/worker/process-post";
import { cleanup, happyRoutes, mockFetch, restoreFetch, seedMedia, seedWorkspace } from "./helpers";

const H = 3_600_000;
const posts: string[] = [];
afterEach(restoreFetch);
after(async () => {
  for (const id of posts) await (await publishQueue().getJob(id))?.remove().catch(() => {});
  await cleanup();
  await closeQueue();
  await db.$disconnect();
});

async function agencyWithApproval() {
  const s = await seedWorkspace({ plan: "PRO", platforms: ["FACEBOOK"] });
  await db.workspace.update({ where: { id: s.workspace.id }, data: { tier: "AGENCY" } });
  await assert.rejects(setApprovalEnabled(s.workspace.id, s.company.id, true), /aprovador/);
  await addApprover(s.workspace.id, s.company.id, { name: "Cliente Ana", email: "ana@cliente.test", phone: "(11) 99999-8888" });
  await setApprovalEnabled(s.workspace.id, s.company.id, true);
  return s;
}

async function newPost(s: Awaited<ReturnType<typeof seedWorkspace>>, when: Date) {
  const media = await seedMedia(s.workspace.id);
  const post = await createPost(s.workspace.id, {
    companyId: s.company.id, createdById: s.user.id, caption: "Promoção", mediaId: media.id, scheduledAt: when, accountIds: [s.accounts.FACEBOOK.id],
  });
  posts.push(post.id);
  return post;
}

const tokensOf = async (postId: string) => {
  // O token só vai no link; nos testes, ciframos com a mesma chave e lemos de volta.
  const { decrypt } = await import("@/lib/crypto");
  return (await db.postApproval.findMany({ where: { postId } })).map((a) => decrypt(a.tokenEnc));
};

test("aprovador: valida contatos; aprovação só no Agência", async () => {
  const s = await seedWorkspace({ plan: "PRO", platforms: [] });
  await assert.rejects(addApprover(s.workspace.id, s.company.id, { name: "Ana", email: "ana@x.test", phone: "" }), /Agência/);
  await db.workspace.update({ where: { id: s.workspace.id }, data: { tier: "AGENCY" } });
  await assert.rejects(addApprover(s.workspace.id, s.company.id, { name: "Ana", email: "", phone: "" }), ApprovalError);
  await assert.rejects(addApprover(s.workspace.id, s.company.id, { name: "Ana", email: "", phone: "123" }), /WhatsApp/);
  const a = await addApprover(s.workspace.id, s.company.id, { name: "Ana", email: "", phone: "11 99999-8888" });
  assert.equal(a.phone, "5511999998888");
  await setApprovalEnabled(s.workspace.id, s.company.id, true);
  // Sem aprovador, a aprovação desliga sozinha.
  await removeApprover(s.workspace.id, a.id);
  assert.equal((await db.company.findUniqueOrThrow({ where: { id: s.company.id } })).approvalEnabled, false);
});

test("post de empresa com aprovação: pede ao cliente, não aceita publicar agora", async () => {
  const s = await agencyWithApproval();
  const media = await seedMedia(s.workspace.id);
  await assert.rejects(createPost(s.workspace.id, {
    companyId: s.company.id, createdById: s.user.id, caption: "x", mediaId: media.id, scheduledAt: new Date(), accountIds: [s.accounts.FACEBOOK.id],
  }), PostError);
  const post = await newPost(s, new Date(Date.now() + 48 * H));
  const p = await db.post.findUniqueOrThrow({ where: { id: post.id } });
  assert.equal(p.approvalStatus, "PENDING");
  const [token] = await tokensOf(post.id);
  assert.equal((await findApproval(token))?.post.id, post.id);

  // Pedido de ajuste exige comentário; editar a legenda manda um novo pedido (link antigo deixa de valer).
  await assert.rejects(decideApproval(token, "CHANGES", ""), /mudar/);
  await decideApproval(token, "CHANGES", "Trocar a foto");
  assert.equal((await db.post.findUniqueOrThrow({ where: { id: post.id } })).approvalNote, "Trocar a foto");
  await updatePostCaption(s.workspace.id, post.id, "Promoção nova");
  assert.equal(await findApproval(token), null);
  const [token2] = await tokensOf(post.id);
  await decideApproval(token2, "APPROVE", null);
  const ok = await db.post.findUniqueOrThrow({ where: { id: post.id } });
  assert.equal(ok.approvalStatus, "APPROVED");
  assert.equal(ok.approvalBy, "Cliente Ana");
});

test("sem aprovação na hora: fica retido; aprovado depois, a agência agenda de novo", async () => {
  const s = await agencyWithApproval();
  const post = await newPost(s, new Date(Date.now() + 2 * H));
  const calls = mockFetch(happyRoutes());
  await processPost(post.id, { lastAttempt: false });
  assert.equal(calls.length, 0); // nada foi para a rede
  const held = await db.post.findUniqueOrThrow({ where: { id: post.id }, include: { targets: true } });
  assert.equal(held.status, "FAILED");
  assert.equal(held.targets[0].error, APPROVAL_HELD_MESSAGE);
  assert.equal(held.approvalHeldNotified, true);
  await assert.rejects(retryPost(s.workspace.id, post.id), /aprovação/);

  const [token] = await tokensOf(post.id);
  assert.deepEqual(await decideApproval(token, "APPROVE", null), { held: true });
  const when = new Date(Date.now() + 5 * H);
  await retryPost(s.workspace.id, post.id, undefined, when);
  const again = await db.post.findUniqueOrThrow({ where: { id: post.id } });
  assert.equal(again.status, "SCHEDULED");
  assert.equal(again.scheduledAt.getTime(), when.getTime());
});

test("lembretes: 24 h e 2 h antes, uma vez cada, só se ainda não aprovou", async () => {
  const s = await agencyWithApproval();
  const post = await newPost(s, new Date(Date.now() + 30 * H));
  // Pedido feito 2 dias antes; agora faltam 20 h → aviso de 24 h.
  await db.post.update({ where: { id: post.id }, data: { approvalRequestedAt: new Date(Date.now() - 48 * H) } });
  const at20h = new Date(post.scheduledAt.getTime() - 20 * H);
  assert.equal(await sendApprovalReminders(at20h), 1);
  assert.equal(await sendApprovalReminders(at20h), 0);
  const at1h = new Date(post.scheduledAt.getTime() - 1 * H);
  assert.equal(await sendApprovalReminders(at1h), 1);
  assert.equal((await db.post.findUniqueOrThrow({ where: { id: post.id } })).approvalRemindersSent, 2);

  // Aprovado: nenhum lembrete.
  const post2 = await newPost(s, new Date(Date.now() + 30 * H));
  await decideApproval((await tokensOf(post2.id))[0], "APPROVE", null);
  assert.equal(await sendApprovalReminders(new Date(post2.scheduledAt.getTime() - 20 * H)), 0);
});
