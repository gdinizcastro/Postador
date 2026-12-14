import { BASE_URL, env } from "@/lib/env";
import { handleMetaDataDeletion } from "@/lib/meta-privacy";
import { parseMetaSignedRequest } from "@/lib/social/meta-signed-request";

// "URL de retorno de chamada de exclusão" do caso de uso Threads (mesmo formato da Meta).
export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  const signed = parseMetaSignedRequest(form?.get("signed_request") as string | null, env.THREADS_APP_SECRET ?? "");
  if (!signed) return Response.json({ error: "signed_request inválido" }, { status: 400 });
  const { code } = await handleMetaDataDeletion(signed.user_id, "threads");
  return Response.json({ url: `${BASE_URL}/exclusao-de-dados/${code}`, confirmation_code: code });
}
