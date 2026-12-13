// Calendário com banco: posts do período, filtros, isolamento entre clientes e arrastar para outro dia.
// Precisa de PostgreSQL e Redis (como os testes da fila).
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { addDays, calendarRange, dayKeyOf, listCalendarEvents, movePostToDay, zonedToUtc } from "@/lib/calendar";
import { db } from "@/lib/db";
import { createPost, PostError } from "@/lib/posts";
import { closeQueue, publishQueue } from "@/lib/queue";
import { cleanup, seedMedia, seedWorkspace } from "./helpers";

const createdPosts: string[] = [];
after(async () => {
  for (const id of createdPosts) await (await publishQueue().getJob(id))?.remove().catch(() => {});
  await cleanup();
  await closeQueue();
  await db.$disconnect();
});

const today = dayKeyOf(new Date());
const future = addDays(today, 10);

async function setup() {
  const s = await seedWorkspace({ platforms: ["FACEBOOK", "INSTAGRAM"] });
  const schedule = async (when: Date, accounts = Object.values(s.accounts)) => {
    const media = await seedMedia(s.workspace.id);
    const p = await createPost(s.workspace.id, {
      companyId: s.company.id, createdById: s.user.id, caption: "Post do calendário", mediaId: media.id,
      scheduledAt: when, accountIds: accounts.map((a) => a.id),
    });
    createdPosts.push(p.id);
    return p;
  };
  return { ...s, schedule };
}

test("lista só os posts do período, com dia e hora de São Paulo", async () => {
  const s = await setup();
  const inside = await s.schedule(zonedToUtc(future, 22, 30)); // 01:30 UTC do dia seguinte
  await s.schedule(zonedToUtc(addDays(future, 60), 10));
  const r = calendarRange("semana", future);
  const events = await listCalendarEvents(s.workspace.id, { from: r.from, to: r.to });
  assert.deepEqual(events.map((e) => e.id), [inside.id]);
  const [e] = events;
  assert.equal(e.day, future);
  assert.equal(e.time, "22:30");
  assert.equal(e.status, "agendada");
  assert.ok(e.canReschedule && e.canCancel && !e.canRetry);
  assert.equal(e.targets.length, 2);
  assert.ok(e.media.url?.startsWith("/media/"));
});

test("filtro por rede e isolamento entre workspaces", async () => {
  const s = await setup();
  const igOnly = await s.schedule(zonedToUtc(future, 9), [s.accounts.INSTAGRAM]);
  const both = await s.schedule(zonedToUtc(future, 10));
  const other = await setup();
  await other.schedule(zonedToUtc(future, 11));

  const r = calendarRange("mes", future);
  const fb = await listCalendarEvents(s.workspace.id, { from: r.from, to: r.to, platform: "FACEBOOK" });
  assert.deepEqual(fb.map((e) => e.id), [both.id]);
  assert.deepEqual(fb[0].targets.map((t) => t.platform), ["FACEBOOK"]);
  const all = await listCalendarEvents(s.workspace.id, { from: r.from, to: r.to });
  assert.deepEqual(all.map((e) => e.id), [igOnly.id, both.id]);
});

test("publicado e com erro aparecem com o status certo", async () => {
  const s = await setup();
  const p = await s.schedule(zonedToUtc(future, 9));
  const [fb, ig] = await db.postTarget.findMany({ where: { postId: p.id }, orderBy: { id: "asc" } });
  await db.postTarget.update({ where: { id: fb.id }, data: { status: "PUBLISHED", url: "https://fb/1", publishedAt: new Date() } });
  await db.postTarget.update({ where: { id: ig.id }, data: { status: "FAILED", error: "Token expirado" } });
  await db.post.update({ where: { id: p.id }, data: { status: "PARTIAL" } });

  const r = calendarRange("semana", future);
  const [e] = await listCalendarEvents(s.workspace.id, { from: r.from, to: r.to });
  assert.equal(e.status, "parcial");
  assert.ok(!e.canReschedule, "já saiu numa rede: não reagenda");
  assert.ok(!e.canCancel, "já saiu numa rede: não cancela");
  assert.ok(e.canRetry);
  assert.ok(e.targets.some((t) => t.error === "Token expirado"));
});

test("arrastar para outro dia mantém o horário e reagenda na fila", async () => {
  const s = await setup();
  const p = await s.schedule(zonedToUtc(future, 14, 45));
  const target = addDays(future, 3);
  await movePostToDay(s.workspace.id, p.id, target);
  const after = await db.post.findUniqueOrThrow({ where: { id: p.id } });
  assert.equal(after.scheduledAt.toISOString(), zonedToUtc(target, 14, 45).toISOString());
  const job = await publishQueue().getJob(p.id);
  assert.ok(job);
  assert.ok(Math.abs(job.opts.delay! - (after.scheduledAt.getTime() - Date.now())) < 15_000);
});

test("arrastar recusa dia passado, post de outro cliente e post que já saiu", async () => {
  const s = await setup();
  const p = await s.schedule(zonedToUtc(future, 9));
  await assert.rejects(movePostToDay(s.workspace.id, p.id, addDays(today, -1)), PostError);
  await assert.rejects(movePostToDay(s.workspace.id, p.id, "2026-02-30"), PostError);

  const intruder = await setup();
  await assert.rejects(movePostToDay(intruder.workspace.id, p.id, addDays(future, 1)), /não encontrada/);

  await db.post.update({ where: { id: p.id }, data: { status: "DONE" } });
  await assert.rejects(movePostToDay(s.workspace.id, p.id, addDays(future, 1)), /ainda não saíram/);
});
