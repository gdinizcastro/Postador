import { z } from "zod";
import { invalid } from "@/lib/api/errors";
import { check, readJson, route } from "@/lib/api/handler";
import { createApiPost, listPosts, STATUS_IN } from "@/lib/api/service";

const listSchema = z.object({
  company_id: z.string().optional(),
  status: z.enum(Object.keys(STATUS_IN) as [string, ...string[]]).optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.string().optional(),
});

export const GET = route(async (ctx, req) => {
  const q = check(listSchema, Object.fromEntries(new URL(req.url).searchParams));
  return { body: await listPosts(ctx, { companyId: q.company_id, status: q.status ? STATUS_IN[q.status] : undefined, from: q.from, to: q.to, limit: q.limit, cursor: q.cursor }) };
});

const format = z.enum(["feed", "reels", "story"]);
// strictObject: campo com nome errado (ex.: "schedule_at") é recusado, em vez de publicar na hora sem avisar.
const createSchema = z.strictObject({
  company_id: z.string(),
  media_id: z.string(),
  caption: z.string().trim().min(1).max(65_000),
  account_ids: z.array(z.string()).min(1).max(100),
  scheduled_at: z.string().min(1).optional(),
  captions: z.record(z.string(), z.string()).optional(),
  facebook_format: format.optional(),
  instagram_format: format.optional(),
});

export const POST = route(async (ctx, req) => {
  const idempotencyKey = req.headers.get("idempotency-key")?.trim() || null;
  if (idempotencyKey && idempotencyKey.length > 200) throw invalid("Idempotency-Key pode ter até 200 caracteres.");
  const { raw, data } = await readJson(req, createSchema);
  const r = await createApiPost(ctx, data, raw, idempotencyKey);
  return { status: r.created ? 201 : 200, body: r.post };
});
