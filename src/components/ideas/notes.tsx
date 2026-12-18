import { IDEA_COLORS, type IdeaColor } from "@/lib/ideas-shared";

export const NOTE: Record<IdeaColor, { bg: string; dot: string; label: string }> = {
  yellow: { bg: "bg-[#FFF4B8]", dot: "bg-[#FFE066]", label: "Amarelo" },
  pink: { bg: "bg-[#FFD9E6]", dot: "bg-[#FF9EBF]", label: "Rosa" },
  blue: { bg: "bg-[#D6E9FF]", dot: "bg-[#8EC1FF]", label: "Azul" },
  green: { bg: "bg-[#D5F5E0]", dot: "bg-[#86E0A6]", label: "Verde" },
};
export const noteOf = (c: string) => NOTE[(IDEA_COLORS as readonly string[]).includes(c) ? (c as IdeaColor) : "yellow"];

export function ColorChoice({ name, value }: { name: string; value: string }) {
  return (
    <div className="flex items-center gap-1.5">
      {IDEA_COLORS.map((c) => (
        <label key={c} title={NOTE[c].label} className="cursor-pointer">
          <input type="radio" name={name} value={c} defaultChecked={value === c} className="peer sr-only" />
          <span className={`block size-6 rounded-full ring-2 ring-transparent ring-offset-1 peer-checked:ring-ink peer-focus-visible:ring-brand ${NOTE[c].dot}`} />
          <span className="sr-only">{NOTE[c].label}</span>
        </label>
      ))}
    </div>
  );
}
