// Mural de ideias por empresa: post-its que o cliente cria, reordena e apaga.
// Tudo filtra pelo workspace do usuário logado (uma ideia de outro cliente nunca é tocada).
import { db } from "./db";
import { NotFoundError } from "./companies";
import { LimitError } from "./limits";

export const IDEA_COLORS = ["yellow", "pink", "blue", "green"] as const;
export type IdeaColor = (typeof IDEA_COLORS)[number];
export const IDEA_MAX_CHARS = 500;
export const IDEAS_PER_COMPANY = 200;

const colorOf = (raw: unknown): IdeaColor =>
  IDEA_COLORS.includes(raw as IdeaColor) ? (raw as IdeaColor) : "yellow";

function textOf(raw: unknown) {
  const text = String(raw ?? "").replace(/\r\n/g, "\n").trim();
  if (!text) throw new LimitError("Escreva a ideia antes de salvar.");
  if ([...text].length > IDEA_MAX_CHARS) throw new LimitError(`A ideia pode ter até ${IDEA_MAX_CHARS} caracteres.`);
  return text;
}

async function companyOrThrow(workspaceId: string, companyId: string) {
  const c = await db.company.findFirst({ where: { id: companyId, workspaceId }, select: { id: true } });
  if (!c) throw new NotFoundError("Empresa não encontrada.");
  return c;
}

async function ideaOrThrow(workspaceId: string, ideaId: string) {
  const idea = await db.idea.findFirst({ where: { id: ideaId, company: { workspaceId } } });
  if (!idea) throw new NotFoundError("Ideia não encontrada.");
  return idea;
}

export async function listIdeas(workspaceId: string, companyId: string) {
  await companyOrThrow(workspaceId, companyId);
  return db.idea.findMany({ where: { companyId }, orderBy: [{ position: "asc" }, { createdAt: "desc" }] });
}

// A ideia nova entra no começo do mural.
export async function createIdea(workspaceId: string, companyId: string, rawText: unknown, rawColor?: unknown) {
  await companyOrThrow(workspaceId, companyId);
  const text = textOf(rawText);
  const count = await db.idea.count({ where: { companyId } });
  if (count >= IDEAS_PER_COMPANY) throw new LimitError(`O mural aceita até ${IDEAS_PER_COMPANY} ideias por empresa. Apague algumas antes.`);
  const first = await db.idea.findFirst({ where: { companyId }, orderBy: { position: "asc" }, select: { position: true } });
  return db.idea.create({ data: { companyId, text, color: colorOf(rawColor), position: (first?.position ?? 1) - 1 } });
}

export async function updateIdea(workspaceId: string, ideaId: string, rawText: unknown, rawColor?: unknown) {
  const idea = await ideaOrThrow(workspaceId, ideaId);
  return db.idea.update({
    where: { id: idea.id },
    data: { text: textOf(rawText), ...(rawColor !== undefined && rawColor !== null ? { color: colorOf(rawColor) } : {}) },
  });
}

// Troca de lugar com a vizinha de cima ("up") ou de baixo ("down"). Nas pontas, não faz nada.
export async function moveIdea(workspaceId: string, ideaId: string, dir: "up" | "down") {
  const idea = await ideaOrThrow(workspaceId, ideaId);
  const all = await db.idea.findMany({
    where: { companyId: idea.companyId },
    orderBy: [{ position: "asc" }, { createdAt: "desc" }],
    select: { id: true },
  });
  const i = all.findIndex((x) => x.id === idea.id);
  const j = dir === "up" ? i - 1 : i + 1;
  if (j < 0 || j >= all.length) return;
  [all[i], all[j]] = [all[j], all[i]];
  // Renumera tudo: corrige empates e buracos de uma vez.
  await db.$transaction(all.map((x, n) => db.idea.update({ where: { id: x.id }, data: { position: n } })));
}

export async function deleteIdea(workspaceId: string, ideaId: string) {
  const idea = await ideaOrThrow(workspaceId, ideaId);
  await db.idea.delete({ where: { id: idea.id } });
}
