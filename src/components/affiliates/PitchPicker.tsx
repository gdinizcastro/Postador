"use client";

import { useState } from "react";
import { CopyButton } from "./CopyButton";
import { LINK_PLACEHOLDER, withLink, type Pitch } from "./pitches";

export type PitchView = Pitch & { plan: string; monthly: string; yearly: string };

// Escolhe para quem indicar e mostra o motivo, a comissão e a mensagem pronta para copiar.
export function PitchPicker({ pitches, link = LINK_PLACEHOLDER }: { pitches: PitchView[]; link?: string }) {
  const [id, setId] = useState(pitches[0].id);
  const cur = pitches.find((p) => p.id === id) ?? pitches[0];
  const text = withLink(cur.message, link);
  const [before, after] = cur.message.split("{link}");
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-10">
      <fieldset className="min-w-0">
        <legend className="sr-only">Quem você quer indicar?</legend>
        <div className="flex flex-col divide-y divide-black/10 border-y border-black/10">
          {pitches.map((p) => (
            <label key={p.id} className="group cursor-pointer py-4 pl-4 pr-2 transition-colors hover:bg-black/[.03] has-checked:bg-brand has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand">
              <input type="radio" name="publico" value={p.id} checked={p.id === cur.id} onChange={() => setId(p.id)} className="sr-only" />
              <span className="block text-lg font-extrabold leading-snug">{p.who}</span>
              <span className="mt-0.5 block text-[15px] text-black/60 group-has-checked:text-white/85">{p.pain}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div aria-live="polite" className="min-w-0">
        <p className="text-xl font-bold leading-snug md:text-2xl">{cur.answer}</p>
        {/* Balão de conversa com a mensagem pronta */}
        <div className="mt-6 rounded-3xl rounded-br-md bg-[#D9FDD3] p-5 text-[17px] leading-relaxed text-ink md:p-6">
          <p className="break-words">{before}<span className="font-semibold text-[#0857c3]">{link}</span>{after}</p>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
          <p className="text-[15px] text-black/70">
            Se assinar o <strong className="text-ink">{cur.plan}</strong>, você recebe <strong className="text-ink">{cur.monthly}</strong> no mensal ou <strong className="text-ink">{cur.yearly}</strong> no anual.
          </p>
          <CopyButton key={cur.id} text={text} label="Copiar mensagem" />
        </div>
      </div>
    </div>
  );
}
