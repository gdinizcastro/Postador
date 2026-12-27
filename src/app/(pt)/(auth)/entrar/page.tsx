import { env } from "@/lib/env";
import { AuthForm } from "@/components/AuthForm";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Entrar",
  description: "Entre na sua conta do Postador.site para agendar e publicar seus posts em todas as redes sociais.",
  path: "/entrar",
});

export default async function Page({ searchParams }: { searchParams: Promise<{ senha?: string; proximo?: string; erro?: string }> }) {
  // Lido a cada pedido (o .env do servidor, não o do build).
  const googleLogin = Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
  const { senha, proximo, erro } = await searchParams;
  // Só caminhos internos (evita mandar a pessoa para outro site depois do login).
  const next = proximo && /^\/(?!\/)[\w\-/]*$/.test(proximo) ? proximo : "/app";
  return (
    <>
      {senha === "ok" && <p className="mb-4 rounded-lg bg-green-50 p-3 text-sm text-green-800">Senha alterada. Entre com a nova senha.</p>}
      {typeof erro === "string" && <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">{erro.slice(0, 200)}</p>}
      <AuthForm mode="entrar" next={next} google={googleLogin} />
    </>
  );
}
