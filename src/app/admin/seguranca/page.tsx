import { Flash } from "@/components/Flash";
import { TwoFactorSetup } from "@/components/admin/TwoFactorSetup";
import { requireAdmin } from "@/lib/admin-session";

export const metadata = { title: "Segurança" };

export default async function Page({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const { user } = await requireAdmin({ step: false });
  const { erro } = await searchParams;
  return (
    <div>
      <h1 className="text-2xl font-bold">Segurança</h1>
      <Flash erro={erro} />
      {user.twoFactorEnabled ? (
        <div className="mt-6 max-w-xl rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-900">
          <p className="font-semibold">Verificação em duas etapas ativa.</p>
          <p className="mt-1">Ao entrar com e-mail e senha, o Postador pede o código do app autenticador. Para abrir o painel de administração, o código é pedido de novo a cada 12 horas, mesmo entrando com Google.</p>
        </div>
      ) : (
        <>
          <p className="mt-2 max-w-2xl text-sm text-black/60">
            O painel de administração exige verificação em duas etapas. Depois de ativar, o login com e-mail e senha também passa a pedir o código do app.
          </p>
          <TwoFactorSetup />
        </>
      )}
    </div>
  );
}
