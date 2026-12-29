"use client";

import Link from "next/link";
import { startTransition, useActionState } from "react";

export type AffiliateFormState = { error?: string; ok?: string };
const input = "mt-1 block w-full rounded-xl border border-black/15 bg-white px-3 py-2.5 text-sm outline-none focus:border-brand";

// Dados de quem recebe. join = primeira vez (pede o aceite do regulamento).
export function AffiliateForm({ action, join = false, defaults = {} }: {
  action: (prev: AffiliateFormState, form: FormData) => Promise<AffiliateFormState>;
  join?: boolean;
  defaults?: { fullName?: string; document?: string; pixKey?: string };
}) {
  const [state, dispatch, pending] = useActionState(action, {});
  return (
    // onSubmit em vez de action: assim o React não limpa os campos quando volta um erro.
    <form className="space-y-4" onSubmit={(e) => {
      e.preventDefault();
      const data = new FormData(e.currentTarget);
      startTransition(() => dispatch(data));
    }}>
      <label className="block text-sm font-medium">Nome completo ou razão social
        <input name="fullName" required minLength={3} maxLength={120} autoComplete="name" defaultValue={defaults.fullName} className={input} />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium">CPF ou CNPJ
          <input name="document" required maxLength={20} autoComplete="off" defaultValue={defaults.document} className={input} />
        </label>
        <label className="block text-sm font-medium">Chave Pix
          <input name="pixKey" required maxLength={80} autoComplete="off" defaultValue={defaults.pixKey} className={input} />
        </label>
      </div>
      <p className="text-xs text-black/55">A chave Pix precisa ser da mesma pessoa ou empresa. Celular: com DDD.</p>
      {join && (
        <label className="flex items-start gap-2.5 text-sm">
          <input type="checkbox" name="accepted" required className="mt-0.5 size-4 flex-none accent-brand" />
          <span>Li e aceito o <Link href="/afiliados/regulamento" target="_blank" className="text-brand underline">regulamento do programa</Link>.</span>
        </label>
      )}
      {state.error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{state.error}</p>}
      {state.ok && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{state.ok}</p>}
      <button disabled={pending} className="rounded-xl bg-brand px-5 py-2.5 font-semibold text-white hover:bg-brand-dark disabled:opacity-60">
        {pending ? "Aguarde…" : join ? "Participar e criar meu link" : "Salvar dados"}
      </button>
    </form>
  );
}
