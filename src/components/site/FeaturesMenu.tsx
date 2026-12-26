import Link from "next/link";
import { FEATURES, featureHref } from "@/components/site/features/catalog";
import { SoonPill } from "@/components/site/features/SoonPill";
import { IconArrowRight, IconChevronDown } from "@/components/site/icons";

// Menu "Funcionalidades" do topo do site. Abre ao passar o mouse, ao tocar (foco) ou com o teclado (Tab),
// só com CSS (.menu-group / .menu-panel em globals.css). O painel se alinha à largura do cabeçalho (o "relative"
// fica no layout do site, não aqui), para não ser cortado nas laterais. No celular, só ícone e nome.
export function FeaturesMenu() {
  return (
    <div className="menu-group">
      <Link href="/funcionalidades" aria-haspopup="true" className="flex items-center gap-1 text-white/75 hover:text-white">
        Funcionalidades <IconChevronDown className="size-4" />
      </Link>
      <div className="menu-panel absolute inset-x-3 z-50 pt-3 md:inset-x-6">
        <div className="rounded-3xl border border-black/5 bg-white p-2 text-ink shadow-[0_30px_70px_rgba(0,0,0,.35)] md:p-3">
          <ul className="grid grid-cols-3 gap-1">
            {FEATURES.map((f) => (
              <li key={f.slug}>
                <Link href={featureHref(f.slug)} className="group flex h-full flex-col items-center gap-1.5 rounded-2xl px-1 py-2.5 text-center transition-colors md:flex-row md:items-start md:gap-3 md:p-2.5 md:text-left hover:bg-[#F2F5FA] focus-visible:bg-[#F2F5FA]">
                  <span className="flex size-10 flex-none items-center justify-center rounded-xl text-white transition-transform group-hover:scale-110" style={{ background: f.color }}><f.Icon className="size-5" /></span>
                  <span>
                    <span className="block text-[13px] font-extrabold leading-tight md:text-base md:leading-normal">{f.label}{f.soon && <SoonPill className="max-md:mx-auto max-md:mt-1 max-md:flex max-md:w-fit md:ml-2" />}</span>
                    <span className="hidden text-sm leading-snug text-black/60 md:block">{f.short}</span>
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
