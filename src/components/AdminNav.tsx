"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconBolt, IconChat, IconGift, IconHome, IconList, IconShield, IconUser } from "@/components/site/icons";

const ITEMS = [
  { href: "/admin", label: "Visão geral", Icon: IconHome },
  { href: "/admin/usuarios", label: "Usuários", Icon: IconUser },
  { href: "/admin/tickets", label: "Tickets", Icon: IconChat },
  { href: "/admin/creditos-x", label: "Créditos do X", Icon: IconBolt },
  { href: "/admin/afiliados", label: "Afiliados", Icon: IconGift },
  { href: "/admin/interessados", label: "Lista de espera (EN)", Icon: IconList },
  { href: "/app/conta#duas-etapas", label: "Segurança", Icon: IconShield },
];

// openTickets: tickets esperando resposta.
export function AdminNav({ openTickets = 0 }: { openTickets?: number }) {
  const path = usePathname();
  const isActive = (href: string) => (href === "/admin" ? path === "/admin" : path === href || path.startsWith(href + "/"));
  return (
    <nav className="flex flex-wrap gap-0.5 md:flex-col">
      {ITEMS.map(({ href, label, Icon }) => (
        <Link key={href} href={href} aria-current={isActive(href) ? "page" : undefined}
          className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] transition-colors ${isActive(href) ? "bg-white/10 font-semibold text-white" : "text-white/65 hover:bg-white/5 hover:text-white"}`}>
          <Icon className={`size-5 ${isActive(href) ? "text-brand-light" : ""}`} />
          {label}
          {href === "/admin/tickets" && openTickets > 0 && (
            <span className="ml-auto rounded-full bg-brand px-2 py-0.5 text-xs font-bold text-white" aria-label={`${openTickets} para responder`}>{openTickets}</span>
          )}
        </Link>
      ))}
    </nav>
  );
}
