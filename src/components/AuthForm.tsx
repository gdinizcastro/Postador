"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { PasswordInput } from "@/components/PasswordInput";

// Login vindo de um conector MCP (ChatGPT, Claude...): o servidor responde com o endereço para
// continuar a autorização. Nesse caso vai para lá em vez do painel.
function followOAuth(data: unknown) {
  const d = data as { redirect?: boolean; url?: string } | null;
  if (d?.redirect && d.url && typeof window !== "undefined" && new URLSearchParams(window.location.search).has("sig")) {
    window.location.href = d.url;
    return true;
  }
  return false;
}

// Mantém o pedido de autorização do conector ao trocar entre "Entrar" e "Criar conta".
const oauthQuery = () =>
  typeof window !== "undefined" && new URLSearchParams(window.location.search).has("sig") ? window.location.search : "";

const input = "w-full rounded-lg border border-black/15 px-3 py-2 outline-none focus:border-brand";

// defaultEmail: e-mail já preenchido (convite da equipe).
// google: login com Google configurado no servidor (GOOGLE_CLIENT_ID/SECRET). Sem isso o botão não aparece.
export function AuthForm({ mode, next = "/app", defaultEmail, google = false }: { mode: "entrar" | "cadastrar"; next?: string; defaultEmail?: string; google?: boolean }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  // Conta com verificação em duas etapas: depois da senha, pede o código do app autenticador.
  const [needsCode, setNeedsCode] = useState(false);
  const [backup, setBackup] = useState(false);
  const [remember, setRemember] = useState(true);
  const [oq, setOq] = useState("");
  // eslint-disable-next-line react-hooks/set-state-in-effect -- lê a URL só no navegador (evita diferença na hidratação)
  useEffect(() => setOq(oauthQuery()), []);

  async function onCode(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const code = String(new FormData(e.currentTarget).get("code")).replace(/\s/g, "");
    const res = backup || code.length > 6
      ? await authClient.twoFactor.verifyBackupCode({ code })
      : await authClient.twoFactor.verifyTotp({ code });
    setLoading(false);
    if (res.error) return setError(backup ? "Código de reserva inválido ou já usado." : "Código inválido. Confira o app autenticador e tente de novo.");
    if (followOAuth(res.data)) return;
    router.push(next);
    router.refresh();
  }

  // Antes o erro era ignorado e o clique parecia não fazer nada.
  async function onGoogle() {
    setError(null);
    setLoading(true);
    const res = await authClient.signIn.social({ provider: "google", callbackURL: next, additionalData: { remember } });
    if (res.error) {
      setLoading(false);
      setError("Não foi possível entrar com o Google agora. Use e-mail e senha ou tente mais tarde.");
    }
  }

  if (needsCode)
    return (
      // key: sem ela o React reaproveita o campo de e-mail do login, com o e-mail já digitado, como campo do código.
      <form key={backup ? "reserva" : "codigo"} onSubmit={onCode} className="flex flex-col gap-4">
        <h1 className="text-2xl font-semibold">Verificação em duas etapas</h1>
        <p className="text-sm text-black/60">{backup ? "Digite um dos códigos de reserva que você guardou ao ativar. Cada um vale uma vez." : "Digite o código de 6 números do seu app autenticador."}</p>
        <label className="text-sm">Código
          <input name="code" inputMode={backup ? "text" : "numeric"} autoComplete={backup ? "off" : "one-time-code"} autoCapitalize="none" spellCheck={false} autoFocus required className={`${input} min-w-0 text-center font-mono text-xl tracking-[0.3em]`} />
        </label>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button disabled={loading} className="rounded-xl bg-brand py-2.5 font-semibold text-white hover:bg-brand-dark disabled:opacity-60">
          {loading ? "Aguarde…" : "Confirmar"}
        </button>
        <button type="button" onClick={() => { setBackup(!backup); setError(null); }} className="text-sm text-brand">
          {backup ? "Usar o app autenticador" : "Usar um código de reserva"}
        </button>
      </form>
    );

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email"));
    const password = String(f.get("password"));
    const res = mode === "cadastrar"
      ? await authClient.signUp.email({ name: String(f.get("name")), email, password })
      : await authClient.signIn.email({ email, password, rememberMe: remember });
    setLoading(false);
    if (res.error) return setError(res.error.message ?? "Não foi possível continuar.");
    if (res.data && "twoFactorRedirect" in res.data && res.data.twoFactorRedirect) return setNeedsCode(true);
    if (followOAuth(res.data)) return;
    router.push(next);
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">{mode === "cadastrar" ? "Criar conta" : "Entrar"}</h1>
      {mode === "cadastrar" && (
        <label className="text-sm">Nome<input name="name" required className={input} /></label>
      )}
      <label className="text-sm">E-mail<input name="email" type="email" required defaultValue={defaultEmail} className={input} /></label>
      <label className="text-sm">Senha<PasswordInput name="password" minLength={8} required className={input} /></label>
      {mode === "entrar" && (
        <div className="-mt-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="size-4 accent-brand" />
            Manter-me conectado
          </label>
          <Link href="/esqueci-senha" className="text-xs text-black/60 hover:text-brand">Esqueci minha senha</Link>
        </div>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button disabled={loading} className="rounded-xl bg-brand font-semibold py-2.5 font-medium text-white hover:bg-brand-dark disabled:opacity-60">
        {loading ? "Aguarde…" : mode === "cadastrar" ? "Começar teste grátis" : "Entrar"}
      </button>
      {google && (
        // data-google / data-cadastro: escondidos no app de iPhone (só login com e-mail e senha; ver mobile/).
        <button type="button" onClick={onGoogle} disabled={loading} data-google=""
          className="rounded-full border border-black/15 py-2.5 text-sm font-medium hover:bg-black/5 disabled:opacity-60">
          Continuar com Google
        </button>
      )}
      <p className="text-center text-sm text-black/60" data-cadastro={mode === "entrar" ? "" : undefined}>
        {mode === "cadastrar"
          ? <>Já tem conta? <Link href={oq ? `/entrar${oq}` : next === "/app" ? "/entrar" : `/entrar?proximo=${encodeURIComponent(next)}`} className="text-brand">Entrar</Link></>
          : <>Não tem conta? <Link href={`/cadastrar${oq}`} className="text-brand">Testar grátis</Link></>}
      </p>
    </form>
  );
}
