import { headers } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import { ConsentButtons } from "@/components/mcp/ConsentButtons";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { mcpContextFor, MCP_UPGRADE_MESSAGE } from "@/lib/mcp/access";

export const metadata = { title: "Autorizar acesso" };

// Tela de consentimento do OAuth: um conector MCP (ChatGPT, Claude...) pede acesso à conta.
export default async function Page({ searchParams }: PageProps<"/autorizar">) {
  const q = await searchParams;
  const query = new URLSearchParams(Object.entries(q).flatMap(([k, v]) => (typeof v === "string" ? [[k, v]] : [])));
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect(`/entrar?${query}`);

  const clientId = query.get("client_id") ?? "";
  const client = clientId ? await db.oauthClient.findUnique({ where: { clientId }, select: { name: true, uri: true } }) : null;
  const ctx = await mcpContextFor(session.user.id);
  const name = client?.name || "Um aplicativo";
  let host = "";
  try {
    host = client?.uri ? new URL(client.uri).host : "";
  } catch {}

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">Conectar ao Postador</h1>
      <p className="text-sm text-black/70">
        <strong>{name}</strong>{host && <span className="text-black/50"> ({host})</span>} quer acessar a sua conta
        <strong> {session.user.email}</strong>.
      </p>
      {ctx?.allowed ? (
        <>
          <ul className="list-disc space-y-1 pl-5 text-sm text-black/70">
            <li>Ver suas empresas, contas conectadas e publicações</li>
            <li>Criar e renomear empresas</li>
            <li>Enviar fotos e vídeos</li>
            <li>Agendar, editar, cancelar e publicar posts nas suas redes</li>
            <li>Salvar ideias no mural</li>
            <li>Ver as estatísticas das suas redes</li>
            <li>Criar imagens, vídeos e análises com a IA do Postador (conta no limite do plano)</li>
          </ul>
          <p className="text-xs text-black/50">Só autorize aplicativos em que você confia. Dá para desconectar quando quiser em Painel → Conectar IA.</p>
          <ConsentButtons />
        </>
      ) : (
        <>
          <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{MCP_UPGRADE_MESSAGE}</p>
          <Link href="/app/plano" className="rounded-xl bg-brand py-2.5 text-center font-semibold text-white hover:bg-brand-dark">Ver planos</Link>
          <ConsentButtons denyOnly />
        </>
      )}
    </div>
  );
}
