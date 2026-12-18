// Peças comuns das ilustrações animadas das páginas de funcionalidades.
// Tudo é decorativo: quem envolve a ilustração dá role="img" e um aria-label descrevendo a cena.

export function Frame({ title, children, className = "", dark = false }: { title: string; children: React.ReactNode; className?: string; dark?: boolean }) {
  return (
    <div className={`overflow-hidden rounded-3xl ${dark ? "border border-white/10 bg-night-2 text-white shadow-[0_30px_60px_rgba(0,0,0,.45)]" : "border border-black/8 bg-white text-ink shadow-[0_24px_60px_rgba(14,17,22,.12)]"} ${className}`}>
      <div className={`flex items-center gap-2 border-b px-4 py-3 ${dark ? "border-white/10" : "border-black/6 bg-[#FAFBFC]"}`}>
        <span className="size-2.5 rounded-full bg-[#FF5F57]" />
        <span className="size-2.5 rounded-full bg-[#FEBC2E]" />
        <span className="size-2.5 rounded-full bg-[#28C840]" />
        <span className={`ml-2 truncate text-xs font-semibold ${dark ? "text-white/55" : "text-black/45"}`}>{title}</span>
      </div>
      <div className="p-4 sm:p-5">{children}</div>
    </div>
  );
}

export function Visual({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) {
  return <div role="img" aria-label={label} className={`relative select-none ${className}`}><div aria-hidden>{children}</div></div>;
}

// "Foto" de exemplo feita só com formas (sem imagem externa).
export function FakePhoto({ variant = 0, className = "" }: { variant?: number; className?: string }) {
  const v = [
    { bg: "#FFE3B3", a: "#FF9F1C", b: "#F25C54" },
    { bg: "#D6E9FF", a: "#4F9BFF", b: "#0A6CF0" },
    { bg: "#D5F5E0", a: "#3DDC84", b: "#14915A" },
    { bg: "#F4F1FF", a: "#B9A6FF", b: "#7A5AF8" },
    { bg: "#FFD9E6", a: "#FF9EBF", b: "#D6246E" },
  ][variant % 5];
  return (
    <div className={`relative overflow-hidden ${className}`} style={{ background: v.bg }}>
      <div className="absolute left-[18%] top-[20%] aspect-square w-[38%] rounded-full" style={{ background: v.a }} />
      <div className="absolute -bottom-[10%] -right-[6%] h-[48%] w-[64%] -rotate-12 rounded-2xl" style={{ background: v.b }} />
    </div>
  );
}

export const Tag = ({ children, tone = "ok" }: { children: React.ReactNode; tone?: "ok" | "info" | "wait" | "err" | "ai" }) => {
  const c = { ok: "bg-[#E7F9EF] text-[#14915A]", info: "bg-[#EEF5FF] text-brand", wait: "bg-[#FFF6DB] text-[#9A6B00]", err: "bg-[#FEECEB] text-[#B42318]", ai: "bg-[#F4F1FF] text-[#6941C6]" }[tone];
  return <span className={`inline-flex flex-none items-center rounded-full px-2 py-0.5 text-[11px] font-bold ${c}`}>{children}</span>;
};
