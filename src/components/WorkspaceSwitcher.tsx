"use client";

import { selectWorkspace } from "@/app/(pt)/app/actions";

type Item = { id: string; name: string; role: string };

// Seletor de conta: aparece só para quem faz parte de mais de uma (ex.: equipe de uma agência + conta própria).
export function WorkspaceSwitcher({ workspaces, activeId }: { workspaces: Item[]; activeId: string }) {
  if (workspaces.length < 2) return null;
  return (
    <form action={selectWorkspace}>
      <label className="mb-1.5 block text-xs text-white/55" htmlFor="workspace-switcher">Conta</label>
      <select
        id="workspace-switcher"
        name="workspaceId"
        defaultValue={activeId}
        key={activeId}
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
        className="w-full truncate rounded-xl border border-white/15 bg-night-2 px-3 py-2.5 text-sm font-medium text-white outline-none focus:border-brand"
      >
        {workspaces.map((w) => <option key={w.id} value={w.id}>{w.name} ({w.role})</option>)}
      </select>
      <noscript><button className="mt-2 text-sm text-brand-light">Trocar</button></noscript>
    </form>
  );
}
