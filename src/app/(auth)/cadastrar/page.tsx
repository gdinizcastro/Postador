import { AuthForm } from "@/components/AuthForm";

export const metadata = { title: "Criar conta" };

// ?plano=pro-ia (vindo da página de preços): depois do cadastro, abre a tela para ligar o teste do Pro + IA.
export default async function Page({ searchParams }: PageProps<"/cadastrar">) {
  const { plano } = await searchParams;
  return <AuthForm mode="cadastrar" next={plano === "pro-ia" ? "/app/plano?testar=pro-ia" : "/app"} />;
}
