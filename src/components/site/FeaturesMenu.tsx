import Link from "next/link";
import { FEATURES, featureHref } from "@/components/site/features/catalog";
import { SoonPill } from "@/components/site/features/SoonPill";
import { IconArrowRight, IconChevronDown } from "@/components/site/icons";

// Menu "Funcionalidades" do topo do site. Abre ao passar o mouse, ao tocar (foco) ou com o teclado (Tab),
// só com CSS (.menu-group / .menu-panel em globals.css).
export function FeaturesMenu() {
  return (
    <div className="menu-group relative">
      <Link href="/funcionalidades" aria-haspopup="true" className="flex items-center gap-1 text-white/75 hover:text-white">
        Funcionalidades <IconChevronDown className="size-4" />
      </Link>
      <div className="menu-panel z-50 pt-3 max-md:fixed max-md:inset-x-3 md:absolute md:left-1/2 md:top-full md:-translate-x-1/2">
        <div className="w-full rounded-3xl border border-black/5 bg-white p-3 text-ink shadow-[0_30px_70px_rgba(0,0,0,.35)] md:w-[600px]">
          <ul className="grid gap-1 sm:grid-cols-2">
            {FEATURES.map((f) => (
              <li key={f.slug}>
                <Link href={featureHref(f.slug)} className="group flex items-start gap-3 rounded-2xl p-3 transition-colors hover:bg-[#F2F5FA] focus-visible:bg-[#F2F5FA]">
                  <span className="flex size-10 flex-none items-center justify-center rounded-xl text-white transition-transform group-hover:scale-110" style={{ background: f.color }}><f.Icon className="size-5" /></span>
                  <span>
                    <span className="block font-extrabold">{f.label}{f.soon && <SoonPill className="ml-2" />}</span>
                    <span className="block text-sm leading-snug text-black/60">{f.short}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <Link href="/funcionalidades" className="mt-1 flex items-center justify-center gap-1.5 rounded-2xl bg-[#F2F5FA] py-3 text-sm font-bold text-brand hover:bg-brand-soft">
            Ver todas as funcionalidades <IconArrowRight className="size-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
