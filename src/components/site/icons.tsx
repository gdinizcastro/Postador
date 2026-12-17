// Ícones simples em traço (sem biblioteca). Decorativos: aria-hidden.
type P = { className?: string };
const base = { fill: "none", stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

export const IconCheck = ({ className = "size-4" }: P) => (
  <svg viewBox="0 0 24 24" strokeWidth={3} className={className} {...base}><path d="M4 12l5 5L20 6" /></svg>
);
export const IconPlane = ({ className = "size-4" }: P) => (
  <svg viewBox="0 0 24 24" strokeWidth={2.4} className={className} {...base}><path d="M22 2L11 13M22 2l-7 20-4-9-9-4z" /></svg>
);
export const IconClock = ({ className = "size-6" }: P) => (
  <svg viewBox="0 0 24 24" strokeWidth={2.2} className={className} {...base}><path d="M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z" /></svg>
);
export const IconBuilding = ({ className = "size-6" }: P) => (
  <svg viewBox="0 0 24 24" strokeWidth={2.2} className={className} {...base}><path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6" /></svg>
);
export const IconCalendar = ({ className = "size-6" }: P) => (
  <svg viewBox="0 0 24 24" strokeWidth={2.2} className={className} {...base}><path d="M3 9h18M7 3v4M17 3v4M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z" /></svg>
);
export const IconSparkle = ({ className = "size-6" }: P) => (
  <svg viewBox="0 0 24 24" strokeWidth={2.2} className={className} {...base}><path d="M12 3l2.5 5.5L20 11l-5.5 2.5L12 19l-2.5-5.5L4 11l5.5-2.5z" /></svg>
);
export const IconLayers = ({ className = "size-6" }: P) => (
  <svg viewBox="0 0 24 24" strokeWidth={2.2} className={className} {...base}><path d="M4 6h16M4 12h10M4 18h7" /></svg>
);
export const IconShield = ({ className = "size-6" }: P) => (
  <svg viewBox="0 0 24 24" strokeWidth={2.2} className={className} {...base}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></svg>
);
export const IconAlert = ({ className = "size-6" }: P) => (
  <svg viewBox="0 0 24 24" strokeWidth={2.4} className={className} {...base}><path d="M12 8v5M12 17h.01M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" /></svg>
);
export const IconPlay = ({ className = "size-4" }: P) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden><path d="M8 5v14l11-7z" /></svg>
);
