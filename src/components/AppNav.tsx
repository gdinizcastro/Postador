"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { IconBuilding, IconCalendar, IconCard, IconChart, IconChat, IconChevronDown, IconHome, IconLink, IconList, IconNote, IconPlug, IconSettings, IconSparkle, IconUser, IconUsers } from "@/components/site/icons";

type Item = { href: string; label: string; Icon: (p: { className?: string }) => React.ReactNode };

// Uso do dia a dia: sempre à vista.
const MAIN: Item[] = [
  { href: "/app", label: "Painel", Icon: IconHome },
  { href: "/app/publicacoes", label: "Publicações", Icon: IconList },
  { href: "/app/calendario", label: "Calendário", Icon: IconCalendar },
  { href: "/app/comentarios", label: "Comentários", Icon: IconChat },
  { href: "/app/insights", label: "Insights", Icon: IconChart },
  { href: "/app/ideias", label: "Mural de ideias", Icon: IconNote },
  { href: "/app/ia", label: "Estúdio de IA", Icon: IconSparkle },
];

// Ajustes, usados de vez em quando: ficam recolhidos em "Configurações".
const SETTINGS: Item[] = [
  { href: "/app/contas", label: "Contas", Icon: IconLink },
  { href: "/app/empresas", label: "Empresas", Icon: IconBuilding },
  { href: "/app/equipe", label: "Equipe", Icon: IconUsers },
  { href: "/app/mcp", label: "Conectar IA", Icon: IconPlug },
  { href: "/app/plano", label: "Plano", Icon: IconCard },
  { href: "/app/conta", label: "Meus dados", Icon: IconUser },
  { href: "/app/suporte", label: "Suporte", Icon: IconChat },
];

const row = (active: boolean) =>
  `flex items-center gap-3 rounded-xl px-3 text-[15px] transition-colors ${active ? "bg-white/10 font-semibold text-white" : "text-white/65 hover:bg-white/5 hover:text-white"}`;

// Menu do painel: destaca a seção atual.
// hide: itens que a pessoa não usa (ex.: Conectar IA para quem não é dono/admin).
export function AppNav({ hide = [] }: { hide?: string[] }) {
  const path = usePathname();
  const isActive = (href: string) => (href === "/app" ? path === "/app" : path === href || path.startsWith(href + "/"));
  const settings = SETTINGS.filter((i) => !hide.includes(i.href));
  // O grupo começa aberto só quando a página atual está nele. O clique da pessoa vale
  // enquanto ela está nesta página: ao trocar, volta ao padrão e o menu continua curto.
  const [toggled, setToggled] = useState<{ path: string; open: boolean } | null>(null);
  const inSettings = settings.some((i) => isActive(i.href));
  const open = toggled?.path === path ? toggled.open : inSettings;

  const link = ({ href, label, Icon }: Item, compact = false) => (
    <Link key={href} href={href} aria-current={isActive(href) ? "page" : undefined} className={`${row(isActive(href))} ${compact ? "py-2" : "py-2.5"}`}>
      <Icon className={`${compact ? "size-4" : "size-5"} ${isActive(href) ? "text-brand-light" : ""}`} />
      {label}
    </Link>
  );

  return (
    <nav className="flex flex-col gap-0.5">
      {MAIN.filter((i) => !hide.includes(i.href)).map((i) => link(i))}
      <button type="button" aria-expanded={open} aria-controls="menu-configuracoes" onClick={() => setToggled({ path, open: !open })}
        className={`${row(inSettings && !open)} py-2.5 text-left`}>
        <IconSettings className={`size-5 ${inSettings ? "text-brand-light" : ""}`} />
        Configurações
        <IconChevronDown className={`ml-auto size-4 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      <div id="menu-configuracoes" hidden={!open} className="ml-5 border-l border-white/10 pl-2">
        {settings.map((i) => link(i, true))}
      </div>
    </nav>
  );
}
