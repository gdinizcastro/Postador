import { notFound } from "next/navigation";
import { findDeletionRequest } from "@/lib/meta-privacy";

export const metadata = { title: "Status da exclusão de dados", robots: { index: false } };

// Página pública que a Meta mostra para quem pediu a exclusão dos dados.
export default async function DeletionStatusPage({ params }: PageProps<"/exclusao-de-dados/[code]">) {
  const { code } = await params;
  const req = await findDeletionRequest(code);
  if (!req) notFound();
  const done = req.status === "COMPLETED";
  return (
    <div className="mx-auto max-w-2xl px-6 py-16">
      <h1 className="text-3xl font-semibold">Exclusão de dados</h1>
      <p className="mt-2 text-sm text-black/60">Código de confirmação: <code className="font-mono">{req.code}</code></p>
      <div className={`mt-8 rounded-2xl p-6 ${done ? "bg-emerald-50" : "bg-amber-50"}`}>
        <p className="font-medium">{done ? "Concluída" : "Em andamento"}</p>
        <p className="mt-2 text-sm">
          {done
            ? `Em ${req.completedAt!.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}, apagamos os acessos às suas Páginas do Facebook e contas do Instagram conectadas ao Postador.site.`
            : "Recebemos seu pedido e estamos apagando os dados ligados à sua conta do Facebook."}
        </p>
      </div>
      <p className="mt-8 text-sm text-black/60">
        Publicações que já saíram nas suas redes continuam lá e podem ser apagadas direto no Facebook ou no Instagram.
      </p>
    </div>
  );
}
