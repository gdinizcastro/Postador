"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/app", label: "Painel" },
  { href: "/app/publicacoes", label: "Publicações" },
  { href: "/app/calendario", label: "Calendário" },
  { href: "/app/contas", label: "Contas" },
  { href: "/app/empresas", label: "Empresas" },
  { href: "/app/plano", label: "Plano" },
  { href: "/app/conta", label: "Meus dados" },
];

// Menu do painel: destaca a seção atual.
export function AppNav() {
  const path = usePathname();
  const isActive = (href: string) => (href === "/app" ? path === "/app" : path === href || path.startsWith(href + "/"));
  return (
    <nav className="flex flex-wrap gap-0.5 md:flex-col">
      {ITEMS.map((i) => (
        <Link
          key={i.href}
          href={i.href}
          aria-current={isActive(i.href) ? "page" : undefined}
          className={`rounded-xl px-3 py-2.5 text-[15px] transition-colors ${isActive(i.href) ? "bg-white/10 font-semibold text-white" : "text-white/65 hover:bg-white/5 hover:text-white"}`}
        >
          {i.label}
        </Link>
      ))}
    </nav>
  );
}
