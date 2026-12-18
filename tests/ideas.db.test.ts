// Mural de ideias: criar (entra no começo), mover, editar, apagar e isolamento entre clientes.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { NotFoundError } from "@/lib/companies";
import { db } from "@/lib/db";
import { createIdea, deleteIdea, IDEA_MAX_CHARS, listIdeas, moveIdea, reorderIdeas, updateIdea } from "@/lib/ideas";
import { LimitError } from "@/lib/limits";
import { closeQueue } from "@/lib/queue";
import { cleanup, seedWorkspace } from "./helpers";

after(async () => {
  await cleanup();
  await closeQueue();
  await db.$disconnect();
});

const texts = async (ws: string, c: string) => (await listIdeas(ws, c)).map((i) => i.text);

test("ideia nova entra no começo; mover troca com a vizinha", async () => {
  const { workspace, company } = await seedWorkspace();
  const a = await createIdea(workspace.id, company.id, "  A  ", "pink");
  const b = await createIdea(workspace.id, company.id, "B");
  const c = await createIdea(workspace.id, company.id, "C", "roxo");
  assert.deepEqual(await texts(workspace.id, company.id), ["C", "B", "A"]);
  assert.equal(a.text, "A");
  assert.equal(a.color, "pink");
  assert.equal(c.color, "yellow"); // cor inválida vira amarelo

  await moveIdea(workspace.id, a.id, "up");
  assert.deepEqual(await texts(workspace.id, company.id), ["C", "A", "B"]);
  await moveIdea(workspace.id, c.id, "up"); // já é a primeira
  await moveIdea(workspace.id, b.id, "down"); // já é a última
  assert.deepEqual(await texts(workspace.id, company.id), ["C", "A", "B"]);
  await moveIdea(workspace.id, c.id, "down");
  assert.deepEqual(await texts(workspace.id, company.id), ["A", "C", "B"]);

  await updateIdea(workspace.id, b.id, "B2", "green");
  await deleteIdea(workspace.id, c.id);
  const list = await listIdeas(workspace.id, company.id);
  assert.deepEqual(list.map((i) => [i.text, i.color]), [["A", "pink"], ["B2", "green"]]);
});

test("texto vazio ou longo demais é recusado", async () => {
  const { workspace, company } = await seedWorkspace();
  await assert.rejects(createIdea(workspace.id, company.id, "   "), LimitError);
  await assert.rejects(createIdea(workspace.id, company.id, "x".repeat(IDEA_MAX_CHARS + 1)), LimitError);
});

test("um cliente não vê nem mexe nas ideias de outro", async () => {
  const one = await seedWorkspace();
  const two = await seedWorkspace();
  const idea = await createIdea(one.workspace.id, one.company.id, "segredo");
  await assert.rejects(listIdeas(two.workspace.id, one.company.id), NotFoundError);
  await assert.rejects(createIdea(two.workspace.id, one.company.id, "x"), NotFoundError);
  await assert.rejects(updateIdea(two.workspace.id, idea.id, "x"), NotFoundError);
  await assert.rejects(moveIdea(two.workspace.id, idea.id, "up"), NotFoundError);
  await assert.rejects(deleteIdea(two.workspace.id, idea.id), NotFoundError);
  assert.deepEqual(await texts(one.workspace.id, one.company.id), ["segredo"]);
});

test("apagar a empresa apaga o mural junto", async () => {
  const { workspace, company } = await seedWorkspace();
  await createIdea(workspace.id, company.id, "some junto");
  await db.company.delete({ where: { id: company.id } });
  assert.equal(await db.idea.count({ where: { companyId: company.id } }), 0);
});

test("arrastar: grava a nova ordem; ideia de fora da lista vai para o fim; id de outro cliente é recusado", async () => {
  const { workspace, company } = await seedWorkspace();
  const other = await seedWorkspace();
  const a = await createIdea(workspace.id, company.id, "A");
  const b = await createIdea(workspace.id, company.id, "B");
  const c = await createIdea(workspace.id, company.id, "C");
  await reorderIdeas(workspace.id, company.id, [a.id, c.id, b.id]);
  assert.deepEqual(await texts(workspace.id, company.id), ["A", "C", "B"]);
  await reorderIdeas(workspace.id, company.id, [b.id, a.id]);
  assert.deepEqual(await texts(workspace.id, company.id), ["B", "A", "C"]);
  const x = await createIdea(other.workspace.id, other.company.id, "X");
  await assert.rejects(reorderIdeas(workspace.id, company.id, [x.id, a.id]), NotFoundError);
  await assert.rejects(reorderIdeas(other.workspace.id, company.id, [a.id]), NotFoundError);
  await assert.rejects(reorderIdeas(workspace.id, company.id, "nada"), LimitError);
});
