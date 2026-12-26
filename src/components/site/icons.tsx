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
export const IconExternal = ({ className = "size-4" }: P) => (
  <svg viewBox="0 0 24 24" strokeWidth={2.2} className={className} {...base}><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></svg>
);
export const IconRetry = ({ className = "size-4" }: P) => (
  <svg viewBox="0 0 24 24" strokeWidth={2.2} className={className} {...base}><path d="M3 12a9 9 0 0 1 15.5-6.2L21 8M21 3v5h-5M21 12a9 9 0 0 1-15.5 6.2L3 16M3 21v-5h5" /></svg>
);
export const IconTrash = ({ className = "size-4" }: P) => (
  <svg viewBox="0 0 24 24" strokeWidth={2.2} className={className} {...base}><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></svg>
);
export const IconPlus = ({ className = "size-4" }: P) => (
  <svg viewBox="0 0 24 24" strokeWidth={2.4} className={className} {...base}><path d="M12 5v14M5 12h14" /></svg>
);
export const IconLock = ({ className = "size-4" }: P) => (
  <svg viewBox="0 0 24 24" strokeWidth={2.2} className={className} {...base}><path d="M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4" /></svg>
);
export const IconUnlink = ({ className = "size-4" }: P) => (
  <svg viewBox="0 0 24 24" strokeWidth={2.2} className={className} {...base}><path d="M9 15l-2 2a3 3 0 0 1-4-4l3-3a3 3 0 0 1 4 0M15 9l2-2a3 3 0 0 1 4 4l-3 3a3 3 0 0 1-4 0M4 4l16 16" /></svg>
);
export const IconImage = ({ className = "size-4" }: P) => (
  <svg viewBox="0 0 24 24" strokeWidth={2.2} className={className} {...base}><path d="M4 5h16v14H4zM4 15l4-4 5 5M14 14l2-2 4 4M15 9h.01" /></svg>
);
export const IconVideo = ({ className = "size-4" }: P) => (
  <svg viewBox="0 0 24 24" strokeWidth={2.2} className={className} {...base}><path d="M3 6h13v12H3zM16 10l5-3v10l-5-3" /></svg>
);
export const IconHome = ({ className = "size-5" }: P) => (
  <svg viewBox="0 0 24 24" strokeWidth={2.2} className={className} {...base}><path d="M3 11l9-7 9 7M5 10v10h5v-6h4v6h5V10" /></svg>
);
export const IconList = ({ className = "size-5" }: P) => (
  <svg viewBox="0 0 24 24" strokeWidth={2.2} className={className} {...base}><path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" /></svg>
);
export const IconLink = ({ className = "size-5" }: P) => (
  <svg viewBox="0 0 24 24" strokeWidth={2.2} className={className} {...base}><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></svg>
);
export const IconCard = ({ className = "size-5" }: P) => (
  <svg viewBox="0 0 24 24" strokeWidth={2.2} className={className} {...base}><path d="M3 6h18v12H3zM3 10h18M7 15h4" /></svg>
);
export const IconUser = ({ className = "size-5" }: P) => (
  <svg viewBox="0 0 24 24" strokeWidth={2.2} className={className} {...base}><path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20c1.5-3.5 4.5-5 8-5s6.5 1.5 8 5" /></svg>
);
export const IconUsers = ({ className = "size-5" }: P) => (
  <svg viewBox="0 0 24 24" strokeWidth={2.2} className={className} {...base}><path d="M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c1.2-3 3.6-4.5 6.5-4.5s5.3 1.5 6.5 4.5M16 4.2a3.5 3.5 0 0 1 0 6.6M18 15.8c1.6.6 2.8 2 3.5 4.2" /></svg>
);
export const IconUpload = ({ className = "size-6" }: P) => (
  <svg viewBox="0 0 24 24" strokeWidth={2} className={className} {...base}><path d="M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" /></svg>
);
export const IconNote = ({ className = "size-5" }: P) => (
  <svg viewBox="0 0 24 24" strokeWidth={2} className={className} {...base}><path d="M5 3h14a2 2 0 0 1 2 2v9l-7 7H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM21 14h-5a2 2 0 0 0-2 2v5M7 8h10M7 12h6" /></svg>
);
export const IconChart = ({ className = "size-5" }: P) => (
  <svg viewBox="0 0 24 24" strokeWidth={2.2} className={className} {...base}><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></svg>
);
export const IconPlug = ({ className = "size-6" }: P) => (
  <svg viewBox="0 0 24 24" strokeWidth={2.2} className={className} {...base}><path d="M9 2v5M15 2v5M6 7h12v4a6 6 0 0 1-12 0zM12 17v5" /></svg>
);
export const IconChevronDown = ({ className = "size-4" }: P) => (
  <svg viewBox="0 0 24 24" strokeWidth={2.4} className={className} {...base}><path d="M6 9l6 6 6-6" /></svg>
);
export const IconBolt = ({ className = "size-5" }: P) => (
  <svg viewBox="0 0 24 24" strokeWidth={2} className={className} {...base}><path d="M13 2 4 14h7l-1 8 9-12h-7z" /></svg>
);
export const IconArrowRight = ({ className = "size-4" }: P) => (
  <svg viewBox="0 0 24 24" strokeWidth={2.4} className={className} {...base}><path d="M5 12h14M13 6l6 6-6 6" /></svg>
);
export const IconMove = ({ className = "size-5" }: P) => (
  <svg viewBox="0 0 24 24" strokeWidth={2.2} className={className} {...base}><path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3" /></svg>
);
export const IconEye = ({ className = "size-5" }: P) => (
  <svg viewBox="0 0 24 24" strokeWidth={2.2} className={className} {...base}><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" /></svg>
);
export const IconChat = ({ className = "size-5" }: P) => (
  <svg viewBox="0 0 24 24" strokeWidth={2.2} className={className} {...base}><path d="M21 12a8 8 0 0 1-8 8H4l2-3.2A8 8 0 1 1 21 12zM9 10.5h8M9 14h5" /></svg>
);
export const IconWindows = ({ className = "size-6" }: P) => (
  <svg viewBox="0 0 24 24" strokeWidth={2.2} className={className} {...base}><path d="M3 5.5l8-1.2V11H3zM13 4l8-1.2V11h-8zM3 13h8v6.7l-8-1.2zM13 13h8v8.2l-8-1.2z" /></svg>
);
export const IconDownload = ({ className = "size-5" }: P) => (
  <svg viewBox="0 0 24 24" strokeWidth={2.4} className={className} {...base}><path d="M12 3v12M7 10l5 5 5-5M4 21h16" /></svg>
);
export const IconSettings = ({ className = "size-5" }: P) => (
  <svg viewBox="0 0 24 24" strokeWidth={2.2} className={className} {...base}><path d="M3 7h9M18 7h3M3 17h3M12 17h9M15 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM9 20a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" /></svg>
);
