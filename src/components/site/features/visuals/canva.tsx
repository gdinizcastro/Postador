import Image from "next/image";
import { PlatformIcon } from "@/components/PlatformIcon";
import { IconArrowRight, IconCheck, IconLock } from "@/components/site/icons";
import { FakePhoto, Frame, Tag, Visual } from "./shared";

// Sem o logo do Canva (regras de marca do Canva): só o nome, em texto.
const CanvaPill = ({ className = "" }: { className?: string }) => (
  <span className={`inline-flex items-center rounded-full bg-gradient-to-r from-[#00C4CC] to-[#7D2AE8] px-3 py-1 text-xs font-bold text-white ${className}`}>Canva</span>
);

// Primeira dobra: o post no Postador, a arte sendo editada no Canva e a volta para o post.
export function CanvaHero() {
  return (
    <Visual label="Uma foto de um post no Postador.site abre no Canva, ganha título e cores, e volta pronta para o post agendado no Instagram e no Facebook">
      <div className="grid items-center gap-4 sm:grid-cols-[1fr_auto_1fr]">
        <Frame title="Nova publicação · Postador.site" dark className="seq-1">
          <FakePhoto variant={0} className="aspect-[4/5] rounded-xl" />
          <span className="anim-glow mt-3 block rounded-xl bg-gradient-to-r from-[#00C4CC] to-[#7D2AE8] py-2 text-center text-sm font-bold">Editar no Canva</span>
        </Frame>
        <IconArrowRight className="seq-2 mx-auto size-8 rotate-90 text-white/50 sm:rotate-0" />
        <Frame title="Editor do Canva" dark className="seq-3">
          <div className="relative">
            <FakePhoto variant={0} className="aspect-[4/5] rounded-xl" />
            <span className="absolute inset-x-3 top-4 rounded-lg bg-white/90 px-3 py-2 text-center text-lg font-black text-[#F25C54]">PROMO DE NATAL</span>
            <span className="absolute bottom-4 left-3 rounded-full bg-night px-3 py-1 text-xs font-bold text-white">-30% hoje</span>
          </div>
          <span className="mt-3 flex items-center justify-between gap-2 text-sm">
            <CanvaPill />
            <span className="rounded-xl bg-white px-3 py-2 font-bold text-night">Voltar ao Postador.site</span>
          </span>
        </Frame>
      </div>
      <div className="seq-4 mx-auto mt-4 flex w-fit items-center gap-2 rounded-2xl border border-white/10 bg-white/[.06] px-3 py-2 text-sm text-white">
        <span className="flex size-7 items-center justify-center rounded-lg bg-white"><Image src="/postador-icone.png" alt="" width={22} height={22} /></span>
        A arte voltou para o post
        <PlatformIcon platform="INSTAGRAM" size="xs" /><PlatformIcon platform="FACEBOOK" size="xs" />
        <span className="rounded-full bg-[#16305A] px-2 py-0.5 text-[11px] font-bold text-[#8DB8FA]">Agendado</span>
      </div>
    </Visual>
  );
}

// Volta automática: legenda, empresa e redes continuam no post.
export function ReturnVisual() {
  return (
    <Visual label="O post no Postador.site depois de voltar do Canva: a arte nova, a mesma legenda e as mesmas redes escolhidas antes">
      <Frame title="Nova publicação · Padaria do Bairro">
        <div className="flex gap-4">
          <div className="relative w-36 flex-none">
            <FakePhoto variant={1} className="aspect-[4/5] rounded-xl" />
            <span className="absolute inset-x-2 top-3 rounded-md bg-white/90 py-1 text-center text-xs font-black text-brand">NOVIDADE</span>
          </div>
          <div className="min-w-0 flex-1 space-y-2.5 text-sm">
            <Tag>Imagem do Canva pronta no post</Tag>
            <p className="rounded-xl bg-[#F6F7F9] p-2.5 text-[13px] text-black/70">“Chegou o pão de fermentação natural! Passa aqui pra provar 🍞”</p>
            <div className="flex flex-wrap items-center gap-1.5">
              <PlatformIcon platform="INSTAGRAM" size="xs" /><PlatformIcon platform="FACEBOOK" size="xs" /><PlatformIcon platform="THREADS" size="xs" />
              <span className="text-xs text-black/50">mesmas redes de antes</span>
            </div>
            <span className="block rounded-xl bg-brand py-2 text-center font-bold text-white">Agendar publicação</span>
          </div>
        </div>
      </Frame>
    </Visual>
  );
}

// Começar do zero no tamanho certo de cada formato.
export function FormatsVisual() {
  const formats = [["Feed", "4:5", "aspect-[4/5]"], ["Quadrado", "1:1", "aspect-square"], ["Story e Reels", "9:16", "aspect-[9/16]"], ["Horizontal", "1,91:1", "aspect-[1.91/1]"]];
  return (
    <Visual label="Quatro formatos para criar no Canva: Feed 4:5, Quadrado 1:1, Story e Reels 9:16 e Horizontal 1,91:1">
      <div className="mx-auto flex max-w-md items-end justify-center gap-3">
        {formats.map(([name, ratio, aspect], i) => (
          <div key={name} className={`seq-${i + 1} flex w-1/4 flex-col items-center gap-2`}>
            <FakePhoto variant={i + 2} className={`${aspect} w-full rounded-xl shadow-[0_14px_30px_rgba(14,17,22,.14)]`} />
            <span className="text-center text-xs font-bold leading-tight">{name}<span className="block font-semibold text-black/45">{ratio}</span></span>
          </div>
        ))}
      </div>
    </Visual>
  );
}

// Conexão segura: autoriza uma vez, desconecta quando quiser.
export function CanvaSecurityVisual() {
  return (
    <Visual label="Tela de autorização do Canva pedindo permissão para o Postador.site e a opção de desconectar em Meus dados">
      <div className="relative mx-auto max-w-sm">
        <div className="rounded-3xl border border-black/8 bg-white p-6 text-center shadow-[0_24px_60px_rgba(14,17,22,.12)]">
          <CanvaPill className="text-sm" />
          <p className="mt-4 text-lg font-extrabold">O Postador.site quer acessar seus designs</p>
          <p className="mt-2 text-sm text-black/60">Para abrir as fotos dos seus posts no Canva e trazer a arte pronta de volta.</p>
          <div className="mt-5 flex gap-2">
            <span className="flex-1 rounded-xl border border-black/15 py-2.5 text-sm font-bold text-black/60">Cancelar</span>
            <span className="anim-glow flex-1 rounded-xl bg-[#7D2AE8] py-2.5 text-sm font-bold text-white">Permitir</span>
          </div>
        </div>
        <div className="anim-bob absolute -bottom-10 -right-2 flex items-center gap-2.5 rounded-2xl bg-night px-3.5 py-2.5 text-white shadow-[0_16px_34px_rgba(0,0,0,.3)] sm:-right-10">
          <IconLock className="size-4 text-go" />
          <span className="text-xs font-semibold">Canva conectado</span>
          <IconCheck className="size-4 text-go" />
        </div>
      </div>
    </Visual>
  );
}
