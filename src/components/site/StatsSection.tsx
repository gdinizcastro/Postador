"use client";

import { useEffect, useRef, useState } from "react";
import { IconCalendar, IconClock, IconLink, IconPlane } from "./icons";

// Números da home. FICTÍCIOS por enquanto (pedido do Gustavo, 17/12/2026): trocar pelos reais depois.
const STATS = [
  { value: 48_320, suffix: "", label: "posts enviados", Icon: IconPlane, color: "#8DB8FA" },
  { value: 12_750, suffix: "", label: "posts agendados", Icon: IconCalendar, color: "#F5C451" },
  { value: 3_900, suffix: " h", label: "horas de trabalho poupadas", Icon: IconClock, color: "#4ADE80" },
  { value: 1_240, suffix: "", label: "contas conectadas", Icon: IconLink, color: "#C3B5FD" },
];

const DURATION_MS = 1800;
const fmt = (n: number) => n.toLocaleString("pt-BR");

// Conta de 0 até o número quando a seção aparece na tela.
function useCountUp(target: number, start: boolean) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!start) return;
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / DURATION_MS);
      setN(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, start]);
  return n;
}

function Stat({ s, start }: { s: (typeof STATS)[number]; start: boolean }) {
  const n = useCountUp(s.value, start);
  return (
    <div className="lift rounded-3xl border border-white/10 bg-white/[.04] px-3 py-6 text-center md:p-7">
      <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-white/10" style={{ color: s.color }}>
        <s.Icon className="size-6" />
      </span>
      <p className="mt-4 text-3xl font-black tabular-nums tracking-tight md:mt-5 md:text-5xl" style={{ color: s.color }}>
        {start ? fmt(n) : fmt(s.value)}{s.suffix}
      </p>
      <p className="mt-2 text-sm font-semibold text-white/75 md:text-[15px]">{s.label}</p>
    </div>
  );
}

export function StatsSection() {
  const ref = useRef<HTMLElement>(null);
  const [start, setStart] = useState(false);
  useEffect(() => {
    const el = ref.current;
    // Sem animação (quem pediu menos movimento ou navegador antigo): os números já aparecem prontos.
    if (!el || typeof IntersectionObserver === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        setStart(true);
        io.disconnect();
      }
    }, { threshold: 0.3 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <section ref={ref} id="numeros" className="bg-dots relative overflow-hidden text-white">
      <div aria-hidden className="pointer-events-none absolute -left-40 -bottom-56 size-[560px] rounded-full bg-[radial-gradient(circle,rgba(10,108,240,.35),rgba(10,108,240,0)_65%)]" />
      <div className="relative mx-auto max-w-6xl px-6 py-24">
        <p className="text-center text-sm font-extrabold tracking-[.12em] text-brand-light">NÚMEROS</p>
        <h2 className="mt-3 text-center text-4xl font-black tracking-tight md:text-5xl">Alguns números legais</h2>
        <div className="mt-14 grid grid-cols-2 gap-4 md:gap-5 lg:grid-cols-4">
          {STATS.map((s) => <Stat key={s.label} s={s} start={start} />)}
        </div>
      </div>
    </section>
  );
}
