"use client";

import { useActionState, useState } from "react";
import { createKeyAction, type CreateKeyState } from "@/app/(pt)/app/api/actions";

const field = "mt-1 block w-full rounded-lg border border-black/15 bg-white px-3 py-2 text-sm text-ink outline-none focus:border-brand";

// Cria uma chave da API e mostra o valor uma única vez, com botão de copiar.
export function KeyCreator({ companies }: { companies: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState<CreateKeyState, FormData>(createKeyAction, null);
  const [copied, setCopied] = useState<string | null>(null);
  return (
    <div className="space-y-3">
      <form action={action} className="grid gap-3 sm:grid-cols-2">
        <label className="text-xs text-black/60">Nome<input name="name" placeholder="Ex.: loja virtual, n8n" maxLength={60} className={field} /></label>
        <label className="text-xs text-black/60">Acesso
          <select name="companyId" className={field}>
            <option value="">Todas as empresas</option>
            {companies.map((c) => <option key={c.id} value={c.id}>Só {c.name}</option>)}
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="readOnly" className="size-4" /> Só leitura (não publica nem altera)</label>
        <button disabled={pending} className="rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-60 sm:justify-self-end">
          {pending ? "Criando…" : "Criar chave"}
        </button>
      </form>
      {state?.erro && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{state.erro}</p>}
      {state?.key && (
        <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm">
          <p className="font-semibold text-emerald-900">Copie agora: esta chave não aparece de novo.</p>
          <div className="mt-2 flex gap-2">
            <code className="min-w-0 flex-1 break-all rounded-lg bg-white px-3 py-2 font-mono text-xs">{state.key}</code>
            <button type="button" onClick={() => { void navigator.clipboard.writeText(state.key!); setCopied(state.key!); }}
              className="shrink-0 rounded-lg border border-black/15 bg-white px-3 text-xs font-medium">
              {copied === state.key ? "Copiada" : "Copiar"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
