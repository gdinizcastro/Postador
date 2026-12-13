import { env } from "@/lib/env";
import { removeMetaUserAccounts } from "@/lib/meta-privacy";
import { parseMetaSignedRequest } from "@/lib/social/meta-signed-request";

// "Desautorizar URL de retorno de chamada" do app da Meta: a pessoa removeu o app
// nas configurações do Facebook, então os tokens dela deixam de valer e são apagados.
export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  const signed = parseMetaSignedRequest(form?.get("signed_request") as string | null, env.META_APP_SECRET ?? "");
  if (!signed) return Response.json({ error: "signed_request inválido" }, { status: 400 });
  const removed = await removeMetaUserAccounts(signed.user_id);
  console.info(`[meta:deauthorize] ${removed} conta(s) removida(s)`);
  return Response.json({ ok: true });
}
