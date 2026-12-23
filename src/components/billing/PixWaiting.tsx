"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

// Copia e cola + espera a confirmação: pergunta ao servidor a cada 5 segundos e, quando o Pix
// for aprovado, vai para a página de agradecimento.
export function PixWaiting({ pixId, code, expiresAt, doneUrl, renewUrl }: { pixId: string; code: string; expiresAt: string; doneUrl: string; renewUrl: string }) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [status, setStatus] = useState<"PENDING" | "APPROVED" | "EXPIRED" | "REFUNDED">("PENDING");

  useEffect(() => {
    if (status !== "PENDING") return;
    const t = setInterval(async () => {
      const r = await fetch(`/api/pix/${pixId}`, { cache: "no-store" }).catch(() => null);
      const j = r?.ok ? await r.json() : null;
      if (!j?.status || j.status === "PENDING") {
        if (Date.now() > new Date(expiresAt).getTime() + 60_000) setStatus("EXPIRED");
        return;
      }
      setStatus(j.status);
      if (j.status === "APPROVED") router.push(doneUrl);
    }, 5000);
    return () => clearInterval(t);
  }, [pixId, status, expiresAt, doneUrl, router]);

  const copy = async () => {
    await navigator.clipboard.writeText(code).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm font-semibold">Pix copia e cola</p>
        <div className="mt-1.5 flex gap-2">
          <input readOnly value={code} onFocus={(e) => e.currentTarget.select()} className="min-w-0 flex-1 rounded-lg border border-black/15 bg-paper px-3 py-2 font-mono text-xs" />
          <button type="button" onClick={copy} className="cta flex-none rounded-lg bg-brand px-4 py-2 text-sm font-bold text-white hover:bg-brand-dark">
            {copied ? "Copiado!" : "Copiar"}
          </button>
        </div>
      </div>
      {status === "PENDING" && (
        <p className="flex items-center gap-2.5 rounded-xl bg-brand-soft p-3 text-sm">
          <span className="size-2.5 flex-none animate-pulse rounded-full bg-brand" />
          Aguardando o pagamento. Assim que o banco confirmar, esta página atualiza sozinha.
        </p>
      )}
      {status === "APPROVED" && <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">Pix confirmado! Abrindo…</p>}
      {(status === "EXPIRED" || status === "REFUNDED") && (
        <p className="rounded-xl bg-red-50 p-3 text-sm text-red-800">
          Este Pix expirou e não pode mais ser pago. <a href={renewUrl} className="font-semibold underline">Gerar um novo Pix</a>
        </p>
      )}
    </div>
  );
}
