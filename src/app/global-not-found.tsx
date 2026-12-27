import type { Metadata } from "next";
import { Logo } from "@/components/Logo";
import { RootDocument } from "@/components/RootDocument";

export const metadata: Metadata = { title: "Página não encontrada · Postador.site", robots: { index: false } };

// Endereço que não existe. Fica fora dos layouts, por isso monta a página inteira.
export default function GlobalNotFound() {
  const link = "rounded-xl px-5 py-3 font-bold";
  return (
    <RootDocument lang="pt-BR">
      <main className="bg-dots flex flex-1 flex-col items-center justify-center px-6 py-20 text-center text-white">
        <Logo onDark />
        <h1 className="mt-10 text-4xl font-black tracking-tight">Página não encontrada</h1>
        <p className="mt-4 max-w-md text-lg text-white/75">O endereço pode ter mudado ou estar com algum erro de digitação.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          {/* <a> comum: esta página fica fora da navegação do Next. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/" className={`${link} bg-brand text-white hover:bg-brand-dark`}>Ir para o início</a>
          <a href="/funcionalidades" className={`${link} border border-white/30 hover:border-white/60`}>Ver funcionalidades</a>
        </div>
      </main>
    </RootDocument>
  );
}
