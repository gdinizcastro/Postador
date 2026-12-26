"use client";

import { useEffect } from "react";

// Renova o login (banco + cookie) ao abrir o painel, no máximo uma vez por dia; o servidor decide se já é hora.
// Sem isto a sessão venceria mesmo para quem usa todo dia (ver deferSessionRefresh em src/lib/auth.ts).
export function KeepSession() {
  useEffect(() => {
    // Lê a resposta até o fim para o navegador não deixar a conexão aberta.
    void fetch("/api/auth/get-session", { method: "POST" }).then((r) => r.text()).catch(() => {});
  }, []);
  return null;
}
