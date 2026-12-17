import Link from "next/link";
import type { Platform } from "@/generated/prisma/enums";
import { PlatformIcon } from "@/components/PlatformIcon";
import { PLATFORM_LABEL } from "@/lib/format";

const pill = "rounded-full text-sm font-semibold";
const on = "bg-ink text-white";
const off = "bg-white ring-1 ring-black/10 hover:ring-black/30";

/** Filtro por rede com o logo de cada uma (Publicações e Calendário). */
export function PlatformFilter({ platforms, active, hrefFor }: { platforms: Platform[]; active?: Platform; hrefFor: (p?: Platform) => string }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Link href={hrefFor(undefined)} aria-current={!active ? "true" : undefined} className={`${pill} px-3.5 py-1.5 ${!active ? on : off}`}>Todas as redes</Link>
      {platforms.map((p) => (
        <Link key={p} href={hrefFor(p)} aria-current={active === p ? "true" : undefined}
          className={`${pill} inline-flex items-center gap-2 py-1 pl-1 pr-3.5 ${active === p ? on : off}`}>
          <PlatformIcon platform={p} size="sm" className="rounded-full" /> {PLATFORM_LABEL[p]}
        </Link>
      ))}
    </div>
  );
}

/** Filtro por empresa (só aparece com mais de uma). */
export function CompanyFilter({ companies, activeId, hrefFor }: { companies: { id: string; name: string }[]; activeId?: string; hrefFor: (id: string) => string }) {
  if (companies.length < 2) return null;
  const item = (id: string, label: string, isOn: boolean) => (
    <Link key={id} href={hrefFor(id)} aria-current={isOn ? "true" : undefined}
      className={`rounded-full px-3 py-1 ${isOn ? "bg-brand-soft font-semibold text-brand-dark" : "hover:text-brand"}`}>{label}</Link>
  );
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="text-black/55">Empresa:</span>
      {item("todas", "Todas", !activeId)}
      {companies.map((c) => item(c.id, c.name, activeId === c.id))}
    </div>
  );
}
