"use client";

import { useActionState } from "react";
import { disableTwoFactor, finishTwoFactor, startTwoFactor, type SetupResult } from "@/app/(pt)/app/conta/two-factor-actions";
import { PasswordInput } from "@/components/PasswordInput";

const input = "w-full rounded-xl border border-black/15 px-4 py-2.5 outline-none focus:border-brand";

// Ativação da verificação em duas etapas: senha → QR Code + códigos de reserva → código do app.
export function TwoFactorSetup() {
  const [state, start, pending] = useActionState<SetupResult | null, FormData>(startTwoFactor, null);
  const [codeError, finish, finishing] = useActionState<string | null, FormData>(finishTwoFactor, null);
  if (!state?.ok)
    return (
      <form action={start} className="mt-4 flex max-w-sm flex-col gap-3">
        <label className="text-sm font-medium">Sua senha do Postador
          <PasswordInput name="password" required autoComplete="current-password" className={input} wrapperClassName="mt-1" />
        </label>
        {state && !state.ok && <p className="text-sm text-red-600">{state.error}</p>}
        <button disabled={pending} className="rounded-xl bg-brand py-2.5 font-semibold text-white hover:bg-brand-dark disabled:opacity-60">
          {pending ? "Aguarde…" : "Continuar"}
        </button>
      </form>
    );
  return (
    <div className="mt-4 grid gap-6 md:grid-cols-2">
      <div className="rounded-2xl border border-black/10 bg-white p-5">
        <h2 className="font-semibold">1. Escaneie no app autenticador</h2>
        <p className="mt-1 text-sm text-black/60">Google Authenticator, Microsoft Authenticator, Authy ou 1Password.</p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={state.qr} alt="QR Code para o app autenticador" className="mt-4 size-52 rounded-lg border border-black/10" />
        <p className="mt-3 text-xs text-black/50">Sem câmera? Digite a chave: <code className="break-all font-mono">{state.secret}</code></p>
      </div>
      <div className="rounded-2xl border border-black/10 bg-white p-5">
        <h2 className="font-semibold">2. Guarde os códigos de reserva</h2>
        <p className="mt-1 text-sm text-black/60">Cada um entra uma vez se você perder o celular. Guarde num lugar seguro: eles não aparecem de novo.</p>
        <ul className="mt-3 grid grid-cols-2 gap-1.5 font-mono text-sm">
          {state.backupCodes.map((c) => <li key={c} className="rounded bg-black/5 px-2 py-1">{c}</li>)}
        </ul>
        <h2 className="mt-6 font-semibold">3. Digite o código do app</h2>
        <form action={finish} className="mt-2 flex flex-col gap-2">
          <input name="code" inputMode="numeric" autoComplete="one-time-code" required maxLength={7} placeholder="000000" aria-label="Código de 6 números do app"
            className="w-full min-w-0 rounded-xl border border-black/15 px-4 py-3 text-center font-mono text-2xl tracking-[0.3em] outline-none focus:border-brand" />
          {codeError && <p role="alert" className="text-sm text-red-600">{codeError}</p>}
          <button disabled={finishing} className="rounded-xl bg-brand py-2.5 font-semibold text-white hover:bg-brand-dark disabled:opacity-60">{finishing ? "Aguarde…" : "Ativar"}</button>
        </form>
      </div>
    </div>
  );
}

// Desativar: confirma com a senha da conta.
export function TwoFactorDisable() {
  const [error, disable, pending] = useActionState<string | null, FormData>(disableTwoFactor, null);
  return (
    <form action={disable} className="mt-4 flex max-w-sm flex-col gap-3">
      <label className="text-sm font-medium">Sua senha do Postador
        <PasswordInput name="password" required autoComplete="current-password" className={input} wrapperClassName="mt-1" />
      </label>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <button disabled={pending} className="rounded-xl border border-red-300 px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60">
        {pending ? "Aguarde…" : "Desativar"}
      </button>
    </form>
  );
}
