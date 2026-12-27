"use client";

import Link from "next/link";
import { selectCompany } from "@/app/(pt)/app/actions";

type Item = { id: string; name: string };

// Seletor de empresa no topo: trocar a opção já envia o formulário.
export function CompanySwitcher({ companies, activeId }: { companies: Item[]; activeId: string | null }) {
  if (companies.length === 0)
    return <Link href="/app/empresas" className="block rounded-xl border border-dashed border-white/25 px-3 py-2.5 text-center text-sm text-white/70 hover:text-white">+ Criar empresa</Link>;
  return (
    <form action={selectCompany}>
      <label className="mb-1.5 block text-xs text-white/55" htmlFor="company-switcher">Empresa</label>
      <select
        id="company-switcher"
        name="companyId"
        defaultValue={activeId ?? undefined}
        key={activeId}
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
        className="w-full truncate rounded-xl border border-white/15 bg-night-2 px-3 py-2.5 text-sm font-medium text-white outline-none focus:border-brand"
      >
        {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
      <noscript><button className="mt-2 text-sm text-brand-light">Trocar</button></noscript>
    </form>
  );
}
