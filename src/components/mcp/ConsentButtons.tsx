"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";

// Permitir ou negar o acesso do conector. O servidor devolve o endereço de volta para o aplicativo.
export function ConsentButtons({ denyOnly = false }: { denyOnly?: boolean }) {
  const [loading, setLoading] = useState<"sim" | "nao" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function answer(accept: boolean) {
    setError(null);
    setLoading(accept ? "sim" : "nao");
    const res = await authClient.oauth2.consent({ accept });
    const url = (res.data as { url?: string } | null)?.url;
    if (url) return void (window.location.href = url);
    setLoading(null);
    setError(res.error?.message ?? "Não foi possível continuar. Tente conectar de novo pelo aplicativo.");
  }

  return (
    <div className="flex flex-col gap-2">
      {error && <p className="text-sm text-red-600">{error}</p>}
      {!denyOnly && (
        <button onClick={() => answer(true)} disabled={!!loading}
          className="rounded-xl bg-brand py-2.5 font-semibold text-white hover:bg-brand-dark disabled:opacity-60">
          {loading === "sim" ? "Aguarde…" : "Permitir"}
        </button>
      )}
      <button onClick={() => answer(false)} disabled={!!loading}
        className="rounded-xl border border-black/15 py-2.5 text-sm font-medium disabled:opacity-60">
        {loading === "nao" ? "Aguarde…" : denyOnly ? "Voltar para o aplicativo" : "Negar"}
      </button>
    </div>
  );
}
