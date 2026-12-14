import { env } from "@/lib/env";
import { removeMetaUserAccounts } from "@/lib/meta-privacy";
import { parseMetaSignedRequest } from "@/lib/social/meta-signed-request";

// "URL de retorno de chamada para desinstalar" do caso de uso Threads: a pessoa removeu o app
// nas configurações do Threads, então os tokens dela deixam de valer e são apagados.
export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  const signed = parseMetaSignedRequest(form?.get("signed_request") as string | null, env.THREADS_APP_SECRET ?? "");
  if (!signed) return Response.json({ error: "signed_request inválido" }, { status: 400 });
  const removed = await removeMetaUserAccounts(signed.user_id, "threads");
  console.info(`[threads:deauthorize] ${removed} conta(s) removida(s)`);
  return Response.json({ ok: true });
}
