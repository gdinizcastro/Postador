import { IconArrowRight, IconCheck, IconPlay, IconSparkle } from "@/components/site/icons";
import { PlatformIcon } from "@/components/PlatformIcon";
import type { Platform } from "@/generated/prisma/enums";

// Ilustração da primeira dobra do Pro + IA: a mesma foto de um bolo vira imagem, vídeo e semana agendada.
// Tudo em SVG, sem imagem externa. `id` separa os recortes de cada cópia do desenho na página.
function Cake({ id }: { id: string }) {
  return (
    <g>
      <ellipse cx="206" cy="372" rx="150" ry="17" fill="#000" opacity=".16" />
      <path d="M176 340h48l10 28h-68z" fill="#DDE6F2" />
      <ellipse cx="200" cy="336" rx="142" ry="17" fill="#C9D5E6" />
      <ellipse cx="200" cy="331" rx="142" ry="17" fill="#F7FAFF" />
      <clipPath id={`${id}-b`}><path d="M92 236h216v84c0 9-48 16-108 16S92 329 92 320z" /></clipPath>
      <g clipPath={`url(#${id}-b)`}>
        <path d="M92 226h216v116H92z" fill="#8A4B2A" />
        <path d="M92 276c36 12 180 12 216 0v13c-36 12-180 12-216 0z" fill="#FFE9D2" />
        <path d="M252 226h56v116h-56z" fill="#5B2C17" opacity=".38" />
      </g>
      <path d="M88 232c0-13 50-22 112-22s112 9 112 22v20c0 13-17 13-18 0-2-9-15-8-16 2v18c0 14-19 14-20 0v-12c-1-9-15-9-16 0v5c0 12-18 12-19 0-1-8-14-8-15 0v22c0 14-20 14-20 0v-20c-1-9-14-9-15 1v6c0 12-18 12-19 0v-12c-1-9-15-8-16 1v14c0 13-19 13-19 0v-21c-1-9-12-9-13-1-2 11-18 10-18-2z" fill="#FF86A6" />
      <path d="M262 215c31 4 50 10 50 17v20c0 13-17 13-18 0-2-9-15-8-16 2v18c0 6-4 10-9 10z" fill="#DB5C80" opacity=".55" />
      <clipPath id={`${id}-t`}><path d="M134 152h132v66c0 8-30 13-66 13s-66-5-66-13z" /></clipPath>
      <g clipPath={`url(#${id}-t)`}>
        <path d="M134 146h132v90H134z" fill="#FFF3E2" />
        <path d="M232 146h34v90h-34z" fill="#EBCDAE" opacity=".7" />
      </g>
      <path d="M130 152c0-10 31-17 70-17s70 7 70 17v12c0 10-14 10-15 0-1-7-12-7-13 1v13c0 11-16 11-17 0v-9c-1-7-12-7-13 0v4c0 9-15 9-16 0-1-6-11-6-12 0v17c0 11-16 11-17 0v-16c-1-7-11-7-12 1v4c0 10-15 10-15 0-1-6-3-8-5-10-3-3-5-6-5-12z" fill="#FF86A6" />
      {[[158, 132], [200, 124], [242, 132]].map(([x, y]) => (
        <g key={x} transform={`translate(${x} ${y})`}>
          <path d="M-17-7C-17-20 17-20 17-7 17 7 6 18 0 18S-17 7-17-7z" fill="#E5273F" />
          <path d="M5-16c8 1 12 4 12 9C17 7 6 18 0 18 9 8 11-4 5-16z" fill="#A9152B" opacity=".6" />
          <path d="M-13-13c5-2 7-6 13-10 6 4 8 8 13 10-6 3-9 1-13 5-4-4-7-2-13-5z" fill="#2FA866" />
          <circle cx="-8" cy="-2" r="1.6" fill="#FFD6A5" /><circle cx="-2" cy="7" r="1.6" fill="#FFD6A5" /><circle cx="2" cy="-3" r="1.6" fill="#FFD6A5" />
        </g>
      ))}
    </g>
  );
}

export function CakeScene({ id, scene, className = "" }: { id: string; scene: "cru" | "festa" | "noite"; className?: string }) {
  return (
    <svg viewBox="0 0 400 480" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden>
      {scene === "cru" && (
        <>
          <path d="M0 0h400v480H0z" fill="#CFCBC3" />
          <path d="M0 0h400v96H0z" fill="#BDB8AE" />
          <path d="M0 95h400v4H0zM132 0h4v97h-4zM268 0h4v97h-4z" fill="#A9A399" />
          <path d="M0 330h400v150H0z" fill="#9A9287" />
          <path d="M0 330h400v8H0z" fill="#B3AB9F" />
        </>
      )}
      {scene === "festa" && (
        <>
          <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#FFC94D" /><stop offset="1" stopColor="#FF9F5A" /></linearGradient>
          <path d="M0 0h400v480H0z" fill={`url(#${id}-bg)`} />
          <circle cx="200" cy="215" r="172" fill="#FFE08A" opacity=".75" />
          <path d="M-10 28c120 62 300 62 420 0" fill="none" stroke="#fff" strokeWidth="4" />
          {["#0A6CF0", "#fff", "#E5273F", "#0A6CF0", "#fff", "#E5273F"].map((c, i) => {
            const x = 28 + i * 64;
            const y = [46, 62, 71, 71, 62, 46][i];
            return <path key={i} d={`M${x} ${y}h38l-19 40z`} fill={c} />;
          })}
          {[[42, 190, 20], [354, 176, -28], [70, 262, 48], [338, 270, 12], [30, 318, -16], [372, 236, 40]].map(([x, y, r], i) => (
            <rect key={i} x={x} y={y} width="15" height="7" rx="2" transform={`rotate(${r} ${x} ${y})`} fill={["#fff", "#E5273F", "#0A6CF0"][i % 3]} />
          ))}
          <path d="M0 344h400v136H0z" fill="#fff" />
          <path d="M0 344h400v10H0z" fill="#E7EEF9" />
          <path d="M0 398c34 26 66 26 100 0s66 26 100 0 66 26 100 0 66 26 100 0v82H0z" fill="#CFE1FD" />
        </>
      )}
      {scene === "noite" && (
        <>
          <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#1A2A6C" /><stop offset="1" stopColor="#3D4FB8" /></linearGradient>
          <path d="M0 0h400v480H0z" fill={`url(#${id}-bg)`} />
          <path d="M200-20 40 350h320z" fill="#8EA6FF" opacity=".28" />
          {[[90, 80], [320, 60], [120, 168], [300, 150], [60, 240], [345, 232]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 2 ? 9 : 14} fill="#FFE08A" opacity={i % 2 ? 0.9 : 0.5} />)}
          <path d="M0 350h400v130H0z" fill="#101B4D" />
          <ellipse cx="200" cy="376" rx="176" ry="28" fill="#5B70E0" opacity=".6" />
        </>
      )}
      <Cake id={id} />
    </svg>
  );
}

const WEEK: { d: string; what: string; p: Platform[] }[] = [
  { d: "Seg", what: "Imagem", p: ["INSTAGRAM", "FACEBOOK"] },
  { d: "Qua", what: "Vídeo", p: ["TIKTOK", "INSTAGRAM"] },
  { d: "Sex", what: "Imagem", p: ["PINTEREST", "THREADS"] },
  { d: "Sáb", what: "Vídeo", p: ["TIKTOK", "FACEBOOK"] },
];

export function PhotoToWeek() {
  return (
    <div role="img" aria-label="Exemplo: a foto simples de um bolo vira uma imagem de festa, um vídeo curto e quatro posts agendados na semana" className="select-none text-ink">
      <div aria-hidden>
        <div className="relative mx-auto h-[350px] max-w-[540px] sm:h-[430px]">
          <div className="absolute left-0 top-7 w-[31%] -rotate-6 bg-white p-2 pb-3 shadow-[0_18px_36px_rgba(3,28,74,.35)]">
            <CakeScene id="cru" scene="cru" className="aspect-[4/5] w-full" />
            <p className="mt-2 text-center text-[13px] font-bold sm:text-sm">Sua foto</p>
          </div>
          <span className="absolute left-[17%] top-[57%] z-10 flex size-14 items-center justify-center rounded-full bg-go text-night shadow-[0_10px_24px_rgba(3,28,74,.3)] sm:size-16"><IconArrowRight className="size-7" /></span>
          <div className="absolute left-[27%] top-0 w-[49%] overflow-hidden rounded-2xl bg-white shadow-[0_26px_54px_rgba(3,28,74,.42)]">
            <div className="flex items-center gap-2 px-3 py-2.5">
              <PlatformIcon platform="INSTAGRAM" size="xs" />
              <span className="truncate text-[13px] font-bold">docesdalu</span>
            </div>
            <CakeScene id="festa" scene="festa" className="aspect-[4/5] w-full" />
            <p className="px-3 py-2.5 text-[13px] leading-snug">Seu aniversário merece esse bolo. Encomende até quinta!</p>
          </div>
          <div className="absolute bottom-0 right-0 w-[31%] rotate-3 overflow-hidden rounded-[1.4rem] border-[5px] border-night bg-night shadow-[0_26px_54px_rgba(3,28,74,.5)]">
            <div className="relative overflow-hidden rounded-[1rem]">
              <CakeScene id="noite" scene="noite" className="aspect-[9/16] w-full" />
              <span className="absolute inset-0 m-auto flex size-11 items-center justify-center rounded-full bg-white text-ink"><IconPlay className="size-5" /></span>
              <span className="absolute bottom-2 left-2 rounded-md bg-night/80 px-1.5 py-0.5 text-[13px] font-bold text-white">8 s</span>
            </div>
          </div>
        </div>
        <ul className="mx-auto mt-5 grid max-w-[540px] grid-cols-4 overflow-hidden rounded-2xl bg-white shadow-[0_18px_40px_rgba(3,28,74,.3)]">
          {WEEK.map((w, i) => (
            <li key={w.d} className={`min-w-0 px-2 py-3 text-center ${i ? "border-l border-black/10" : ""}`}>
              <p className="text-sm font-extrabold">{w.d}</p>
              <p className="text-[13px] text-black/65">{w.what}</p>
              <p className="mt-1.5 flex justify-center gap-1">{w.p.map((p) => <PlatformIcon key={p} platform={p} size="xs" />)}</p>
              <IconCheck className="mx-auto mt-1.5 size-4 text-[#14915A]" />
            </li>
          ))}
        </ul>
        <p className="mt-3 flex items-center justify-center gap-1.5 text-sm text-white/85"><IconSparkle className="size-4" /> Exemplo ilustrativo</p>
      </div>
    </div>
  );
}
