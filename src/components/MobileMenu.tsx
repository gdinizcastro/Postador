"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { IconPlane } from "@/components/site/icons";

// Menu do painel no celular (e no app de celular): barra fina no topo com o botão ☰;
// tocando, o menu cobre a tela inteira. No computador (md+) é o menu lateral de sempre.
export function MobileMenu({ logo, canPublish, children }: { logo: React.ReactNode; canPublish: boolean; children: React.ReactNode }) {
  const path = usePathname();
  // Guarda a página em que o menu foi aberto: trocou de página, ele fecha sozinho.
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === path;
  const close = () => setOpenAt(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpenAt(null); };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [open]);

  return (
    <div className="bg-night md:w-64 md:flex-none">
      <div className="sticky top-0 z-40 flex items-center justify-between gap-3 bg-night px-4 py-3 md:hidden">
        {logo}
        <div className="flex items-center gap-2">
          {canPublish && (
            <Link href="/app/publicacoes/nova" aria-label="Nova publicação" className="flex size-10 items-center justify-center rounded-xl bg-brand text-white">
              <IconPlane />
            </Link>
          )}
          <button type="button" aria-label="Abrir menu" aria-expanded={open} onClick={() => setOpenAt(path)}
            className="flex size-10 items-center justify-center rounded-xl bg-white/10 text-white">
            <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
          </button>
        </div>
      </div>
      <aside
        // Toque num link do menu: fecha (mesmo se for a página atual).
        onClick={(e) => { if ((e.target as HTMLElement).closest("a")) close(); }}
        className={`${open ? "fixed inset-0 z-50 flex" : "hidden"} flex-col gap-5 overflow-y-auto bg-night px-4 py-5 text-white md:sticky md:top-0 md:flex md:h-screen`}
      >
        <div className="flex items-center justify-between gap-3 px-1">
          {logo}
          <button type="button" aria-label="Fechar menu" onClick={close}
            className="flex size-10 items-center justify-center rounded-xl bg-white/10 text-white md:hidden">
            <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>
        {children}
      </aside>
    </div>
  );
}
