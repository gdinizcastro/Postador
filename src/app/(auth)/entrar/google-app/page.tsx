import { GoogleForApp } from "./GoogleForApp";

export const metadata = { title: "Entrar com Google", robots: { index: false } };

// Aberta pelo app de celular no navegador do celular (o Google não deixa entrar dentro de apps).
// ?c= é o desafio do app (ver src/lib/native-app.ts).
export default async function Page({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const { c } = await searchParams;
  const ok = typeof c === "string" && /^[A-Za-z0-9_-]{43}$/.test(c);
  return ok ? <GoogleForApp challenge={c} /> : <p className="text-sm text-black/60">Link inválido. Volte ao app e toque em “Continuar com Google” de novo.</p>;
}
