import type { Platform } from "@/generated/prisma/enums";
import { PLATFORM_LABEL } from "@/lib/format";
import { PlatformIcon } from "@/components/PlatformIcon";
import { IconCheck, IconClock, IconPlane } from "./icons";

// Ilustração da primeira dobra: um post sai do Postador e chega a cada rede, que ganha um ✓.
// Só CSS (classes anim-* em globals.css); com "reduzir movimento" fica parada e completa.
export type HeroText = { aria: string; badge: string; caption: string; tags: string; button: string; done: string; doneSub: string };
const PT: HeroText = {
  aria: "Animação: um post enviado pelo Postador.site é publicado em {n} redes sociais", badge: "VÍDEO 0:15", caption: "Promoção de Natal começa hoje!",
  tags: "#natal #promoção #loja", button: "Agendar hoje 18:00", done: "{n} redes publicadas", doneSub: "enquanto você atendia clientes",
};

export function HeroAnimation({ platforms, text = PT }: { platforms: Platform[]; text?: HeroText }) {
  const n = (s: string) => s.replace("{n}", String(platforms.length));
  return (
    <div className="relative" role="img" aria-label={n(text.aria)}>
      <div className="flex items-center">
        <div className="relative z-10 w-44 flex-none rounded-2xl bg-white p-3 text-ink shadow-[0_30px_60px_rgba(0,0,0,.45)] sm:w-56">
          <div className="relative h-28 overflow-hidden rounded-xl bg-[#FFE3B3] sm:h-36">
            <div className="absolute left-6 top-7 size-20 rounded-full bg-[#FF9F1C]" />
            <div className="absolute -bottom-3.5 -right-2.5 h-16 w-28 -rotate-12 rounded-2xl bg-[#F25C54]" />
            <span className="absolute left-2.5 top-2.5 rounded-full bg-night/75 px-2 py-0.5 text-[11px] font-bold text-white">{text.badge}</span>
          </div>
          <div className="anim-type mt-2.5 w-full text-[13px] font-semibold">{text.caption}</div>
          <div className="mt-1 text-xs text-brand">{text.tags}</div>
          <div className="mt-3 flex items-center justify-center gap-2 rounded-lg bg-brand py-2 text-[13px] font-bold text-white">
            <IconPlane className="size-4" /> {text.button}
          </div>
        </div>
        <ul className="-ml-1.5 flex min-w-0 flex-1 flex-col gap-2.5 sm:gap-3">
          {platforms.map((p, i) => (
            <li key={p} className="flex items-center">
              <span className="relative h-0.5 min-w-6 flex-1 bg-white/15">
                <span className="anim-fly absolute -top-1 left-0 size-2.5 rounded-full bg-brand-light shadow-[0_0_12px_#4F9BFF]" style={{ animationDelay: `${(i * 0.32).toFixed(2)}s` }} />
              </span>
              <span className="flex flex-none items-center gap-2 rounded-xl border border-white/12 bg-white/6 px-2 py-1.5 sm:w-48 sm:gap-2.5 sm:px-2.5">
                <PlatformIcon platform={p} size="sm" />
                <span className="hidden flex-1 truncate text-sm font-semibold sm:block">{PLATFORM_LABEL[p]}</span>
                <span className="anim-ok flex size-5.5 items-center justify-center rounded-full bg-go text-night" style={{ animationDelay: `${(i * 0.32).toFixed(2)}s` }}>
                  <IconCheck className="size-3" />
                </span>
              </span>
            </li>
          ))}
        </ul>
      </div>
      <div className="anim-bob absolute -bottom-12 left-6 z-20 flex items-center gap-2.5 rounded-2xl bg-white px-3.5 py-2.5 text-ink shadow-[0_16px_34px_rgba(0,0,0,.35)] sm:left-28">
        <span className="flex size-9 items-center justify-center rounded-xl bg-[#E7F9EF] text-[#14915A]"><IconClock className="size-5" /></span>
        <span className="text-[13px] leading-tight"><strong>{n(text.done)}</strong><br /><span className="text-black/55">{text.doneSub}</span></span>
      </div>
    </div>
  );
}
