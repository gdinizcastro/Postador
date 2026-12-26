import { route } from "@/lib/api/handler";
import { retryApiPost } from "@/lib/api/service";

// Tenta de novo só as redes que deram erro.
export const POST = route<{ id: string }>(async (ctx, _req, { id }) => ({ body: await retryApiPost(ctx, id) }));
