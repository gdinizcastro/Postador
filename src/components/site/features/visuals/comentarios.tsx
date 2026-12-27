import type { Platform } from "@/generated/prisma/enums";
import { PlatformIcon } from "@/components/PlatformIcon";
import { IconChat, IconCheck, IconClock, IconEye, IconRetry, IconTrash } from "@/components/site/icons";
import { PLATFORM_LABEL } from "@/lib/format";
import { FakePhoto, Frame, Tag, Visual } from "./shared";

const Avatar = ({ letter, color }: { letter: string; color: string }) => (
  <span className="flex size-8 flex-none items-center justify-center rounded-full text-xs font-bold text-white" style={{ background: color }}>{letter}</span>
);

// Primeira dobra: comentários de várias redes na mesma tela e uma resposta sendo escrita.
export function CommentsHero() {
  const rows: { p: Platform; name: string; text: string; color: string }[] = [
    { p: "INSTAGRAM", name: "Marina", text: "Que horas sai a próxima fornada?", color: "#D6246E" },
    { p: "FACEBOOK", name: "Carlos", text: "Vocês entregam no centro?", color: "#0A6CF0" },
    { p: "YOUTUBE", name: "Dona Lúcia", text: "Fiz a receita e deu certo!", color: "#E8590C" },
  ];
  return (
    <Visual label="Tela de comentários do Postador.site com perguntas vindas do Instagram, do Facebook e do YouTube e uma resposta sendo escrita" className="pb-8">
      <Frame title="Comentários · Padaria do Bairro" dark>
        <div className="flex flex-wrap gap-2 text-xs font-bold">
          <span className="rounded-full bg-white px-3 py-1 text-night">Todas as redes</span>
          <span className="rounded-full border border-white/15 px-3 py-1 text-white/70">Sem resposta</span>
        </div>
        <ul className="mt-4 space-y-2.5">
          {rows.map((r, i) => (
            <li key={r.name} className={`seq-${i + 1} rounded-2xl border border-white/10 bg-white/[.04] p-3`}>
              <div className="flex items-center gap-3">
                <Avatar letter={r.name[0]} color={r.color} />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-white/60">{r.name}</p>
                  <p className="text-sm font-semibold">{r.text}</p>
                </div>
                <PlatformIcon platform={r.p} size="xs" />
              </div>
              {i === 0 && (
                <div className="ml-11 mt-3 flex items-center gap-2 rounded-xl border border-white/10 bg-night p-2">
                  <div className="min-w-0 flex-1"><div className="anim-type text-[13px]" style={{ animationDuration: "6s" }}>Às 17h! 🥖</div></div>
                  <span className="anim-glow flex-none rounded-lg bg-brand px-3 py-1.5 text-xs font-bold">Responder</span>
                </div>
              )}
            </li>
          ))}
        </ul>
      </Frame>
      <div className="anim-bob absolute bottom-0 right-4 flex items-center gap-2.5 rounded-2xl bg-white px-3.5 py-2.5 text-ink shadow-[0_16px_34px_rgba(0,0,0,.35)]">
        <span className="flex size-9 items-center justify-center rounded-xl bg-[#F9EFFC] text-[#9C36B5]"><IconChat className="size-5" /></span>
        <span className="text-[13px] leading-tight"><strong>Primeiro comentário enviado</strong><br /><span className="text-black/55">logo depois do post</span></span>
      </div>
    </Visual>
  );
}

// Primeiro comentário: o campo na nova publicação e como fica embaixo do post.
export function FirstCommentVisual() {
  return (
    <Visual label="Campo de primeiro comentário na nova publicação e o comentário aparecendo embaixo do post publicado, com o nome da própria padaria">
      <Frame title="Nova publicação">
        <p className="text-xs font-bold text-black/50">Legenda</p>
        <p className="mt-1 rounded-xl border border-black/10 p-3 text-sm">Fornada nova saindo agora! 🥖</p>
        <p className="mt-3 text-xs font-bold text-black/50">Primeiro comentário (opcional)</p>
        <p className="mt-1 rounded-xl border-2 border-[#9C36B5] p-3 text-sm">Encomendas pelo link da bio 👆 #padaria #pãoquentinho</p>
      </Frame>
      <div className="seq-2 relative mx-auto -mt-3 w-[88%] rounded-3xl border border-black/8 bg-white p-4 shadow-[0_20px_50px_rgba(14,17,22,.16)]">
        <div className="flex gap-3">
          <FakePhoto className="size-16 flex-none rounded-xl" />
          <div className="min-w-0 flex-1 text-sm">
            <p className="flex items-center gap-2 font-bold"><PlatformIcon platform="INSTAGRAM" size="xs" /> padariadobairro</p>
            <p className="mt-1 text-black/70">Fornada nova saindo agora! 🥖</p>
          </div>
        </div>
        <div className="seq-3 mt-3 flex gap-2.5 border-t border-black/8 pt-3 text-sm">
          <Avatar letter="P" color="#9C36B5" />
          <p><strong>padariadobairro</strong> Encomendas pelo link da bio 👆 <span className="text-brand">#padaria #pãoquentinho</span></p>
        </div>
      </div>
    </Visual>
  );
}

// Novas tentativas: o post já saiu e só o comentário é reenviado.
export function RetryCommentVisual() {
  const rows = [
    { Icon: IconCheck, t: "Post publicado", d: "18:00", tag: <Tag>Publicado</Tag> },
    { Icon: IconClock, t: "A rede não aceitou o comentário", d: "18:00", tag: <Tag tone="wait">Tentando de novo</Tag> },
    { Icon: IconRetry, t: "Primeiro comentário enviado", d: "18:01", tag: <Tag>Comentado</Tag> },
  ];
  return (
    <Visual label="Andamento de um post: publicado às 18:00, comentário recusado pela rede e enviado na nova tentativa às 18:01">
      <Frame title="Publicações">
        <ul className="divide-y divide-black/6">
          {rows.map((r, i) => (
            <li key={r.t} className={`seq-${i + 1} flex items-center gap-3 py-3.5`}>
              <span className="flex size-9 flex-none items-center justify-center rounded-xl bg-[#F9EFFC] text-[#9C36B5]"><r.Icon className="size-4.5" /></span>
              <span className="min-w-0 flex-1 text-sm font-semibold leading-tight">{r.t}<span className="block text-xs font-normal text-black/50">{r.d}</span></span>
              {r.tag}
            </li>
          ))}
        </ul>
      </Frame>
    </Visual>
  );
}

// Moderar: responder, ocultar ou excluir.
export function ModerateVisual() {
  return (
    <Visual label="Um elogio com a resposta da padaria e um comentário de propaganda sendo ocultado">
      <Frame title="Comentários do post">
        <div className="seq-1 flex gap-3">
          <Avatar letter="A" color="#14915A" />
          <div className="min-w-0 flex-1 text-sm">
            <p className="font-bold">Ana</p>
            <p className="text-black/70">Melhor pão do bairro 😍</p>
            <p className="seq-2 mt-2 rounded-xl bg-[#F6F7F9] p-2.5"><strong>Padaria do Bairro</strong> Obrigada, Ana! Volte sempre 💛</p>
          </div>
          <PlatformIcon platform="FACEBOOK" size="xs" />
        </div>
        <div className="seq-3 mt-4 flex gap-3 border-t border-black/8 pt-4">
          <Avatar letter="?" color="#8A94A3" />
          <div className="min-w-0 flex-1 text-sm">
            <p className="font-bold">Perfil desconhecido</p>
            <p className="text-black/40 line-through">Ganhe dinheiro fácil, clique aqui</p>
            <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs font-bold">
              <span className="inline-flex items-center gap-1 rounded-lg border border-black/15 px-2.5 py-1 text-black/65"><IconEye className="size-3.5" /> Ocultar</span>
              <span className="inline-flex items-center gap-1 rounded-lg border border-[#F3C6C2] px-2.5 py-1 text-[#B42318]"><IconTrash className="size-3.5" /> Excluir</span>
              <span className="seq-4"><Tag tone="wait">Oculto</Tag></span>
            </div>
          </div>
          <PlatformIcon platform="INSTAGRAM" size="xs" />
        </div>
      </Frame>
    </Visual>
  );
}

// O que cada rede permite.
export function CommentNetworksVisual() {
  const rows: { p: Platform; hide: boolean; del: string }[] = [
    { p: "FACEBOOK", hide: true, del: "sim" },
    { p: "INSTAGRAM", hide: true, del: "sim" },
    { p: "YOUTUBE", hide: true, del: "sim" },
    { p: "THREADS", hide: true, del: "não" },
    { p: "BLUESKY", hide: false, del: "só os seus" },
  ];
  const Yes = () => <IconCheck className="mx-auto size-4 text-[#14915A]" />;
  return (
    <div className="overflow-hidden rounded-3xl border border-black/8 bg-white shadow-[0_24px_60px_rgba(14,17,22,.12)]">
      <table className="w-full text-center text-xs sm:text-sm">
        <caption className="sr-only">O que dá para fazer com os comentários em cada rede</caption>
        <thead className="bg-[#FAFBFC] text-[10px] text-black/55 sm:text-xs">
          <tr>
            <th scope="col" className="py-3 pl-3 text-left sm:pl-4">Rede</th>
            <th scope="col" className="px-0.5 sm:px-1">1º comentário</th>
            <th scope="col" className="px-0.5 sm:px-1">Responder</th>
            <th scope="col" className="px-0.5 sm:px-1">Ocultar</th>
            <th scope="col" className="px-0.5 sm:px-1 pr-2 sm:pr-3">Excluir</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-black/6">
          {rows.map((r) => (
            <tr key={r.p}>
              <th scope="row" className="py-3.5 pl-3 text-left sm:pl-4 font-bold"><span className="flex items-center gap-1.5 sm:gap-2"><PlatformIcon platform={r.p} size="xs" /> {PLATFORM_LABEL[r.p]}</span></th>
              <td><Yes /><span className="sr-only">sim</span></td>
              <td><Yes /><span className="sr-only">sim</span></td>
              <td>{r.hide ? <><Yes /><span className="sr-only">sim</span></> : <span className="text-black/45">não</span>}</td>
              <td className="pr-2 sm:pr-3">{r.del === "sim" ? <><Yes /><span className="sr-only">sim</span></> : <span className="text-black/45">{r.del}</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
