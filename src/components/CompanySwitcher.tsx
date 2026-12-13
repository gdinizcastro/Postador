"use client";

import Link from "next/link";
import { selectCompany } from "@/app/app/actions";

type Item = { id: string; name: string };

// Seletor de empresa no topo: trocar a opção já envia o formulário.
export function CompanySwitcher({ companies, activeId }: { companies: Item[]; activeId: string | null }) {
  if (companies.length === 0)
    return <Link href="/app/empresas" className="rounded-full border border-dashed border-black/20 px-3 py-1 text-sm text-black/60 hover:text-brand">+ Criar empresa</Link>;
  return (
    <form action={selectCompany}>
      <label className="sr-only" htmlFor="company-switcher">Empresa ativa</label>
      <select
        id="company-switcher"
        name="companyId"
        defaultValue={activeId ?? undefined}
        key={activeId}
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
        className="max-w-56 truncate rounded-full border border-black/15 bg-white px-3 py-1 text-sm font-medium outline-none focus:border-brand"
      >
        {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
      <noscript><button className="ml-2 text-sm text-brand">Trocar</button></noscript>
    </form>
  );
}
