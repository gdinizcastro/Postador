"use client";

import { useState } from "react";

const WEEKS_PER_MONTH = 52 / 12;
const hours = (min: number) => (min / 60).toLocaleString("pt-BR", { maximumFractionDigits: 1 });

function Slider({ id, label, value, min, max, unit, onChange }: { id: string; label: string; value: number; min: number; max: number; unit: string; onChange: (n: number) => void }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-4">
        <label htmlFor={id} className="font-semibold text-white/90">{label}</label>
        <output htmlFor={id} className="flex-none text-xl font-black tabular-nums">{value} <span className="text-sm font-semibold text-white/70">{unit}</span></output>
      </div>
      <input id={id} type="range" min={min} max={max} value={value} onChange={(e) => onChange(Number(e.target.value))} className="mt-1 h-11 w-full cursor-pointer accent-brand-light" />
    </div>
  );
}

// Conta com os números da própria pessoa: repetir o post em cada rede x enviar uma vez só.
export function TimeCalculator({ maxNetworks }: { maxNetworks: number }) {
  const [posts, setPosts] = useState(5);
  const [networks, setNetworks] = useState(4);
  const [minutes, setMinutes] = useState(6);
  const once = posts * WEEKS_PER_MONTH * minutes;
  const manual = once * networks;
  return (
    <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
      <div className="space-y-5">
        <Slider id="calc-posts" label="Posts por semana" value={posts} min={1} max={14} unit={posts === 1 ? "post" : "posts"} onChange={setPosts} />
        <Slider id="calc-redes" label="Redes em que você posta" value={networks} min={2} max={maxNetworks} unit="redes" onChange={setNetworks} />
        <Slider id="calc-minutos" label="Tempo para postar em cada rede" value={minutes} min={2} max={20} unit="min" onChange={setMinutes} />
      </div>
      <div aria-live="polite">
        <p className="text-lg text-white/80">Você recupera por mês</p>
        <p className="text-7xl font-black leading-none tracking-tight text-go md:text-8xl">{hours(manual - once)} h</p>
        <div className="mt-8 space-y-4">
          {[
            { l: "Repetindo em cada aplicativo", v: manual, c: "bg-white/35" },
            { l: "Com um envio só no Postador.site", v: once, c: "bg-go" },
          ].map((r) => (
            <div key={r.l}>
              <p className="flex justify-between gap-4"><span className="text-white/80">{r.l}</span><strong className="flex-none tabular-nums">{hours(r.v)} h</strong></p>
              <div className="mt-1.5 h-4 rounded-full bg-white/10"><div className={`h-full rounded-full transition-[width] ${r.c}`} style={{ width: `${(r.v / manual) * 100}%` }} /></div>
            </div>
          ))}
        </div>
        <p className="mt-5 text-sm text-white/65">Estimativa feita com os números que você escolheu. Não inclui o tempo de criar a arte e escrever a legenda.</p>
      </div>
    </div>
  );
}
