import { route } from "@/lib/api/handler";
import { companies } from "@/lib/api/service";

export const GET = route(async (ctx) => ({ body: { data: await companies(ctx) } }));
