import { IconCheck } from "@/components/site/icons";
import { LINK_PLACEHOLDER } from "./pitches";

// Primeira dobra: a conversa em que alguém indica o Postador.site e, no fim, a comissão.
// As falas entram uma vez, em ordem (.chat-in em globals.css). Com "reduzir movimento", já aparece pronta.
const CHAT = [
  { me: false, t: "Não estou dando conta de postar em todas as redes da loja 😩" },
  { me: true, t: "Usa o Postador.site. Você envia uma vez e ele publica em todas, na hora marcada." },
  { me: true, t: "Testa sem cartão. É o meu link de indicação:", link: true },
  { me: false, t: "Já agendei a semana inteira! Vou assinar o plano anual." },
];

export function HeroChat({ amount }: { amount: string }) {
  return (
    <div className="relative mx-auto w-full max-w-md pb-14" role="img" aria-label={`Exemplo de conversa: você envia seu link para uma pessoa que tem loja, ela assina o plano anual e sua comissão é de ${amount}`}>
      <div aria-hidden className="overflow-hidden rounded-[2rem] bg-[#EFE7DD] text-ink shadow-[0_40px_80px_rgba(0,0,0,.5)]">
        <div className="flex items-center gap-3 bg-white px-5 py-3.5">
          <span className="flex size-10 items-center justify-center rounded-full bg-[#FFB347] font-black text-white">C</span>
          <span className="leading-tight"><strong className="block">Carla da loja</strong><span className="text-sm text-black/60">conversa de exemplo</span></span>
        </div>
        <div className="flex min-h-[19rem] flex-col gap-2.5 px-4 pb-20 pt-5 text-[15px] leading-snug">
          {CHAT.map((c, i) => (
            <p key={i} style={{ animationDelay: `${0.3 + i * 0.9}s` }}
              className={`chat-in max-w-[84%] rounded-2xl px-3.5 py-2.5 ${c.me ? "self-end rounded-br-sm bg-[#D9FDD3]" : "self-start rounded-bl-sm bg-white"}`}>
              {c.t}{c.link && <span className="mt-0.5 block font-semibold text-[#0857c3]">{LINK_PLACEHOLDER}</span>}
            </p>
          ))}
        </div>
      </div>
      <div aria-hidden style={{ animationDelay: "4.3s" }} className="chat-in absolute bottom-0 left-4 right-4 flex items-center gap-4 rounded-3xl bg-go p-5 text-night shadow-[0_24px_50px_rgba(0,0,0,.4)] sm:-left-8 sm:right-12">
        <span className="flex size-12 flex-none items-center justify-center rounded-full bg-night text-go"><IconCheck className="size-6" /></span>
        <span className="leading-tight"><span className="block font-semibold">Sua comissão, plano anual</span><strong className="block text-3xl font-black tracking-tight">{amount}</strong></span>
      </div>
    </div>
  );
}
