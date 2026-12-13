import { BASE_URL, env } from "@/lib/env";
import { handleMetaDataDeletion } from "@/lib/meta-privacy";
import { parseMetaSignedRequest } from "@/lib/social/meta-signed-request";

// "URL de solicitação de exclusão de dados" do app da Meta. Apaga os dados e devolve
// o link de acompanhamento e o código de confirmação, no formato que a Meta exige.
export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  const signed = parseMetaSignedRequest(form?.get("signed_request") as string | null, env.META_APP_SECRET ?? "");
  if (!signed) return Response.json({ error: "signed_request inválido" }, { status: 400 });
  const { code } = await handleMetaDataDeletion(signed.user_id);
  return Response.json({ url: `${BASE_URL}/exclusao-de-dados/${code}`, confirmation_code: code });
}
