"use client";

import { useState, useSyncExternalStore } from "react";

// Campo de data/hora no fuso do navegador que envia o valor em ISO (UTC) num campo escondido,
// para o servidor (em UTC) não errar o horário. Só aparece depois de montar no navegador,
// porque o fuso do servidor é outro.
const toLocalInput = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
const noop = () => () => {};

export function LocalDateTimeInput({ name, defaultValue, className, required }: {
  name: string; defaultValue?: string; className?: string; required?: boolean;
}) {
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  const [local, setLocal] = useState<string | null>(null);
  const value = local ?? (mounted && defaultValue ? toLocalInput(new Date(defaultValue)) : "");
  const iso = value ? new Date(value).toISOString() : "";
  return (
    <>
      <input type="datetime-local" value={value} required={required} disabled={!mounted}
        onChange={(e) => setLocal(e.target.value)} className={className} />
      <input type="hidden" name={name} value={iso} />
    </>
  );
}
