import { z } from "zod";
import { readJson, route } from "@/lib/api/handler";
import { cancelApiPost, getPost, updateApiPost } from "@/lib/api/service";

type P = { id: string };

export const GET = route<P>(async (ctx, _req, { id }) => ({ body: await getPost(ctx, id) }));

const patchSchema = z.strictObject({ caption: z.string().trim().min(1).max(65_000).optional(), scheduled_at: z.string().min(1).optional() })
  .refine((v) => v.caption !== undefined || v.scheduled_at !== undefined, { error: "Envie caption ou scheduled_at." });

export const PATCH = route<P>(async (ctx, req, { id }) => {
  const { data } = await readJson(req, patchSchema);
  return { body: await updateApiPost(ctx, id, data) };
});

export const DELETE = route<P>(async (ctx, _req, { id }) => {
  await cancelApiPost(ctx, id);
  return { body: { id, canceled: true } };
});
