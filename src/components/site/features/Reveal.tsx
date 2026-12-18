"use client";

import { useEffect, useRef, useState } from "react";

// Faz o bloco subir e aparecer quando entra na tela. No servidor (e sem JavaScript) o conteúdo já vem
// visível; só o que está abaixo da dobra é escondido no navegador e revelado ao rolar.
export function Reveal({ children, className = "", delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"idle" | "wait" | "in">("idle");
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (el.getBoundingClientRect().top < window.innerHeight * 0.92) return; // já está na tela
    setState("wait");
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { setState("in"); io.disconnect(); }
    }, { rootMargin: "0px 0px -8% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const cls = state === "wait" ? "reveal-wait" : state === "in" ? "reveal-in" : "";
  return <div ref={ref} className={`${cls} ${className}`} style={state === "in" && delay ? { transitionDelay: `${delay}ms` } : undefined}>{children}</div>;
}
