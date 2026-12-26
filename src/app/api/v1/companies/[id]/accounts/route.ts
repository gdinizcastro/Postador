import { route } from "@/lib/api/handler";
import { companyAccounts } from "@/lib/api/service";

export const GET = route<{ id: string }>(async (ctx, _req, { id }) => ({ body: { data: await companyAccounts(ctx, id) } }));
