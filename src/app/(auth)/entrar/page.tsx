import { AuthForm } from "@/components/AuthForm";

export const metadata = { title: "Entrar" };

export default async function Page({ searchParams }: { searchParams: Promise<{ senha?: string }> }) {
  const { senha } = await searchParams;
  return (
    <>
      {senha === "ok" && <p className="mb-4 rounded-lg bg-green-50 p-3 text-sm text-green-800">Senha alterada. Entre com a nova senha.</p>}
      <AuthForm mode="entrar" />
    </>
  );
}
