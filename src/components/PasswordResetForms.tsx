"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { PasswordInput } from "@/components/PasswordInput";

const input = "w-full rounded-lg border border-black/15 px-3 py-2 outline-none focus:border-brand";
const button = "rounded-xl bg-brand font-semibold py-2.5 font-medium text-white hover:bg-brand-dark disabled:opacity-60";

export function ForgotPasswordForm() {
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const email = String(new FormData(e.currentTarget).get("email"));
    const res = await authClient.requestPasswordReset({ email, redirectTo: "/redefinir-senha" });
    setLoading(false);
    if (res.error) return setError(res.error.message ?? "Não foi possível enviar agora. Tente de novo.");
    setSent(true);
  }

  if (sent)
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-2xl font-semibold">Confira seu e-mail</h1>
        <p className="text-sm text-black/70">Se existir uma conta com esse e-mail, enviamos um link para criar uma nova senha. O link vale por 1 hora.</p>
        <Link href="/entrar" className="text-center text-sm text-brand">Voltar para entrar</Link>
      </div>
    );

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">Esqueci minha senha</h1>
      <p className="text-sm text-black/70">Informe o e-mail da sua conta e enviaremos um link para criar uma nova senha.</p>
      <label className="text-sm">E-mail<input name="email" type="email" required className={input} /></label>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button disabled={loading} className={button}>{loading ? "Enviando…" : "Enviar link"}</button>
      <Link href="/entrar" className="text-center text-sm text-black/60">Voltar para entrar</Link>
    </form>
  );
}

export function ResetPasswordForm() {
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get("token");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!token || params.get("error"))
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-2xl font-semibold">Link inválido</h1>
        <p className="text-sm text-black/70">Este link expirou ou já foi usado. Peça um novo.</p>
        <Link href="/esqueci-senha" className={`${button} text-center`}>Pedir novo link</Link>
      </div>
    );

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const f = new FormData(e.currentTarget);
    const newPassword = String(f.get("password"));
    if (newPassword !== String(f.get("confirm"))) return setError("As senhas não são iguais.");
    setLoading(true);
    const res = await authClient.resetPassword({ newPassword, token: token! });
    setLoading(false);
    if (res.error) return setError(res.error.message ?? "Não foi possível trocar a senha. Peça um novo link.");
    router.push("/entrar?senha=ok");
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">Criar nova senha</h1>
      <label className="text-sm">Nova senha<PasswordInput name="password" minLength={8} required autoComplete="new-password" className={input} /></label>
      <label className="text-sm">Repita a nova senha<PasswordInput name="confirm" minLength={8} required autoComplete="new-password" className={input} /></label>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button disabled={loading} className={button}>{loading ? "Salvando…" : "Salvar nova senha"}</button>
    </form>
  );
}
