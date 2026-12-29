"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconBuilding, IconCalendar, IconCard, IconChart, IconChat, IconGift, IconHome, IconLink, IconList, IconNote, IconSparkle, IconUser, IconUsers } from "@/components/site/icons";

const ITEMS = [
  { href: "/app", label: "Painel", Icon: IconHome },
  { href: "/app/publicacoes", label: "Publicações", Icon: IconList },
  { href: "/app/calendario", label: "Calendário", Icon: IconCalendar },
  { href: "/app/comentarios", label: "Comentários", Icon: IconChat },
  { href: "/app/insights", label: "Insights", Icon: IconChart },
  { href: "/app/ideias", label: "Mural de ideias", Icon: IconNote },
  { href: "/app/ia", label: "Estúdio de IA", Icon: IconSparkle },
  { href: "/app/contas", label: "Contas", Icon: IconLink },
  { href: "/app/empresas", label: "Empresas", Icon: IconBuilding },
  { href: "/app/equipe", label: "Equipe", Icon: IconUsers },
  { href: "/app/mcp", label: "IA e API", Icon: IconSparkle },
  { href: "/app/plano", label: "Plano", Icon: IconCard },
  { href: "/app/conta", label: "Meus dados", Icon: IconUser },
  { href: "/app/afiliados", label: "Afiliados", Icon: IconGift },
  { href: "/app/suporte", label: "Suporte", Icon: IconChat },
];

// Menu do painel: destaca a seção atual.
// hide: itens que a pessoa não usa (ex.: Equipe para quem não é dono/admin).
export function AppNav({ hide = [] }: { hide?: string[] }) {
  const path = usePathname();
  const under = (href: string) => path === href || path.startsWith(href + "/");
  // A tela da API fica dentro de "IA e API".
  const isActive = (href: string) => (href === "/app" ? path === "/app" : under(href) || (href === "/app/mcp" && under("/app/api")));
  return (
    <nav className="flex flex-col">
      {ITEMS.filter((i) => !hide.includes(i.href)).map(({ href, label, Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={isActive(href) ? "page" : undefined}
          className={`flex items-center gap-3 rounded-lg px-3 py-2 text-[15px] leading-5 md:py-1.5 md:text-sm transition-colors ${isActive(href) ? "bg-white/10 font-semibold text-white" : "text-white/65 hover:bg-white/5 hover:text-white"}`}
        >
          <Icon className={`size-[18px] ${isActive(href) ? "text-brand-light" : ""}`} />
          {label}
        </Link>
      ))}
    </nav>
  );
}
