// Selo "Em breve" das funcionalidades anunciadas antes de serem liberadas (campo `soon` do catálogo).
export const SoonPill = ({ className = "" }: { className?: string }) => (
  <span className={`inline-flex items-center whitespace-nowrap rounded-full bg-[#FFE08A] px-2 py-0.5 text-xs font-bold text-[#5C4300] ${className}`}>Em breve</span>
);
