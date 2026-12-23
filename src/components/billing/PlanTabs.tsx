import Link from "next/link";
import { X_ENABLED } from "@/lib/features";

const TABS = [
  { key: "plano", href: "/app/plano", label: "Seu plano" },
  { key: "x", href: "/app/plano/creditos-x", label: "Créditos do X" },
] as const;

// Abas da seção Plano. Com o X desligado só existe o plano, então as abas somem.
export function PlanTabs({ current }: { current: (typeof TABS)[number]["key"] }) {
  if (!X_ENABLED) return null;
  return (
    <nav aria-label="Plano" className="mb-6 flex gap-6 border-b border-black/10">
      {TABS.map((t) => (
        <Link key={t.key} href={t.href} aria-current={t.key === current ? "page" : undefined}
          className={`-mb-px border-b-2 pb-3 text-[15px] ${t.key === current ? "border-brand font-bold text-brand" : "border-transparent text-black/60 hover:text-black"}`}>
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
