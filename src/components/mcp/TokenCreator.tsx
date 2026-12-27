"use client";

import { useActionState, useState } from "react";
import { createTokenAction, type CreateTokenState } from "@/app/(pt)/app/mcp/actions";

// Cria um token pessoal e mostra o valor uma única vez, com botão de copiar.
export function TokenCreator() {
  const [state, action, pending] = useActionState<CreateTokenState, FormData>(createTokenAction, null);
  const [copied, setCopied] = useState(false);
  return (
    <div className="space-y-3">
      <form action={action} className="flex flex-wrap gap-2">
        <input name="name" placeholder="Nome (ex.: n8n, Cursor)" maxLength={60}
          className="min-w-0 flex-1 rounded-lg border border-black/15 px-3 py-2 text-sm outline-none focus:border-brand" />
        <button disabled={pending} className="rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-60">
          {pending ? "Criando…" : "Criar token"}
        </button>
      </form>
      {state?.erro && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{state.erro}</p>}
      {state?.token && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm">
          <p className="font-semibold text-emerald-900">Copie agora: este token não aparece de novo.</p>
          <div className="mt-2 flex gap-2">
            <code className="min-w-0 flex-1 break-all rounded-lg bg-white px-3 py-2 font-mono text-xs">{state.token}</code>
            <button type="button" onClick={() => { void navigator.clipboard.writeText(state.token!); setCopied(true); }}
              className="shrink-0 rounded-lg border border-black/15 bg-white px-3 text-xs font-medium">
              {copied ? "Copiado" : "Copiar"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
