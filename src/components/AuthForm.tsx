"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

const input = "w-full rounded-lg border border-black/15 px-3 py-2 outline-none focus:border-brand";

export function AuthForm({ mode }: { mode: "entrar" | "cadastrar" }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email"));
    const password = String(f.get("password"));
    const res = mode === "cadastrar"
      ? await authClient.signUp.email({ name: String(f.get("name")), email, password })
      : await authClient.signIn.email({ email, password });
    setLoading(false);
    if (res.error) return setError(res.error.message ?? "Não foi possível continuar.");
    router.push("/app");
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">{mode === "cadastrar" ? "Criar conta" : "Entrar"}</h1>
      {mode === "cadastrar" && (
        <label className="text-sm">Nome<input name="name" required className={input} /></label>
      )}
      <label className="text-sm">E-mail<input name="email" type="email" required className={input} /></label>
      <label className="text-sm">Senha<input name="password" type="password" minLength={8} required className={input} /></label>
      {mode === "entrar" && (
        <Link href="/esqueci-senha" className="-mt-2 self-end text-xs text-black/60 hover:text-brand">Esqueci minha senha</Link>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button disabled={loading} className="rounded-xl bg-brand font-semibold py-2.5 font-medium text-white hover:bg-brand-dark disabled:opacity-60">
        {loading ? "Aguarde…" : mode === "cadastrar" ? "Começar teste grátis" : "Entrar"}
      </button>
      <button type="button" onClick={() => authClient.signIn.social({ provider: "google", callbackURL: "/app" })}
        className="rounded-full border border-black/15 py-2.5 text-sm font-medium">
        Continuar com Google
      </button>
      <p className="text-center text-sm text-black/60">
        {mode === "cadastrar"
          ? <>Já tem conta? <Link href="/entrar" className="text-brand">Entrar</Link></>
          : <>Não tem conta? <Link href="/cadastrar" className="text-brand">Testar grátis</Link></>}
      </p>
    </form>
  );
}
