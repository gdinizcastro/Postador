import { route } from "@/lib/api/handler";
import { accountInfo } from "@/lib/api/service";

// Plano, limites e uso do mês.
export const GET = route(async (ctx) => ({ body: await accountInfo(ctx) }));
