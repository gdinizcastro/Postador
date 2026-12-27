"use client";

import { useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";

export function GoogleForApp({ challenge }: { challenge: string }) {
  const [error, setError] = useState(false);

  async function start(retry = false) {
    if (retry) setError(false);
    const res = await authClient.signIn.social({ provider: "google", callbackURL: `/api/app/para-o-app?c=${challenge}` });
    if (res.error) setError(true);
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- o erro só aparece depois da resposta do Google
    void start();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só ao abrir a página
  }, []);

  return (
    <div className="flex flex-col gap-4 text-center">
      <h1 className="text-2xl font-semibold">Entrar com Google</h1>
      <p className="text-sm text-black/60">{error ? "Não foi possível abrir o Google agora." : "Abrindo o Google…"}</p>
      <button type="button" onClick={() => start(true)} className="rounded-xl bg-brand py-3 font-semibold text-white hover:bg-brand-dark">
        {error ? "Tentar de novo" : "Continuar com Google"}
      </button>
    </div>
  );
}
