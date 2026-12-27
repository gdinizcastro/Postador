"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { deleteIdeaAction, moveIdeaAction, reorderIdeasAction, updateIdeaAction } from "@/app/(pt)/app/ideias/actions";
import { IconTrash } from "@/components/site/icons";
import { IDEA_MAX_CHARS } from "@/lib/ideas-shared";
import { ColorChoice, noteOf } from "./notes";

type Idea = { id: string; text: string; color: string };
const iconBtn = "flex size-8 items-center justify-center rounded-lg text-black/55 hover:bg-black/10 hover:text-black disabled:opacity-25 disabled:hover:bg-transparent";
// Onde clicar não começa um arraste (botões, campos, links).
const INTERACTIVE = "button, a, input, textarea, select, summary, label, details[open]";

// Mural com arrastar e soltar: com o mouse, arraste o post-it de qualquer ponto; no celular, pela
// alça ⠿ no topo (o resto do post-it continua rolando a página). As setas seguem funcionando.
// readOnly: Leitor da equipe só vê o mural (sem arrastar, editar nem apagar).
export function IdeaBoard({ ideas, readOnly = false }: { ideas: Idea[]; readOnly?: boolean }) {
  const [list, setList] = useState(ideas);
  const [dragId, setDragId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const start = useRef<{ id: string; x: number; y: number; moved: boolean; before: string[] } | null>(null);

  function onPointerDown(e: React.PointerEvent<HTMLLIElement>, id: string) {
    if (readOnly) return;
    const target = e.target as HTMLElement;
    const onHandle = !!target.closest("[data-drag-handle]");
    if (e.button !== 0) return;
    if (e.pointerType !== "mouse" && !onHandle) return;
    if (!onHandle && target.closest(INTERACTIVE)) return;
    start.current = { id, x: e.clientX, y: e.clientY, moved: false, before: list.map((i) => i.id) };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function onPointerMove(e: React.PointerEvent<HTMLLIElement>) {
    const s = start.current;
    if (!s) return;
    if (!s.moved) {
      if (Math.hypot(e.clientX - s.x, e.clientY - s.y) < 6) return;
      s.moved = true;
      setDragId(s.id);
    }
    // Post-it que está embaixo do ponteiro (ignorando o que está sendo arrastado).
    const over = document.elementsFromPoint(e.clientX, e.clientY)
      .map((el) => (el as HTMLElement).closest<HTMLElement>("[data-idea-id]"))
      .find((el) => el && el.dataset.ideaId !== s.id);
    const overId = over?.dataset.ideaId;
    if (!overId) return;
    setList((cur) => {
      const from = cur.findIndex((i) => i.id === s.id);
      const to = cur.findIndex((i) => i.id === overId);
      if (from < 0 || to < 0 || from === to) return cur;
      const next = [...cur];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
  }

  async function onPointerUp() {
    const s = start.current;
    start.current = null;
    if (!s?.moved) return;
    setDragId(null);
    const ids = list.map((i) => i.id);
    if (ids.join() === s.before.join()) return;
    setError(null);
    const res = await reorderIdeasAction(ids);
    if (res.error) {
      setError(res.error);
      setList((cur) => s.before.map((id) => cur.find((i) => i.id === id)!).filter(Boolean));
    }
  }

  return (
    <>
      {!readOnly && <p className="mt-6 text-xs text-black/50">Arraste os post-its para mudar a ordem (no celular, pela alça ⠿ no topo).</p>}
      {error && <p role="alert" className="mt-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <ul className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {list.map((idea, i) => {
          const note = noteOf(idea.color);
          const dragging = dragId === idea.id;
          return (
            <li key={idea.id} data-idea-id={idea.id}
              onPointerDown={(e) => onPointerDown(e, idea.id)} onPointerMove={onPointerMove}
              onPointerUp={onPointerUp} onPointerCancel={onPointerUp}
              className={`relative flex min-h-44 select-none flex-col rounded-md p-4 pt-6 transition-[transform,box-shadow] md:cursor-grab ${note.bg}
                ${dragging ? "z-10 scale-105 cursor-grabbing shadow-[0_18px_40px_rgba(0,0,0,.25)] ring-2 ring-brand" : `shadow-[0_8px_18px_rgba(0,0,0,.12)] ${i % 2 ? "rotate-[0.6deg]" : "-rotate-[0.6deg]"}`}`}>
              {!readOnly && <span data-drag-handle aria-hidden title="Arrastar"
                className="absolute inset-x-0 top-0 flex h-6 cursor-grab touch-none items-center justify-center text-sm leading-none text-black/30">⠿</span>}
              <p className="flex-1 whitespace-pre-wrap break-words text-[15px] leading-snug text-ink">{idea.text}</p>

              {!readOnly && <><details className="mt-3">
                <summary className="cursor-pointer list-none text-xs font-semibold text-black/55 hover:text-black">Editar</summary>
                <form action={updateIdeaAction} className="mt-2 flex flex-col gap-2">
                  <input type="hidden" name="id" value={idea.id} />
                  <textarea name="text" required maxLength={IDEA_MAX_CHARS} rows={4} defaultValue={idea.text} aria-label="Texto da ideia"
                    className="w-full select-text rounded-md border border-black/15 bg-white/70 px-2 py-1.5 text-sm outline-none focus:border-brand" />
                  <div className="flex items-center justify-between gap-2">
                    <ColorChoice name="color" value={idea.color} />
                    <button className="rounded-lg bg-ink px-3 py-1 text-xs font-semibold text-white">Salvar</button>
                  </div>
                </form>
              </details>

              <div className="mt-2 flex items-center gap-1 border-t border-black/10 pt-2">
                <form action={moveIdeaAction}>
                  <input type="hidden" name="id" value={idea.id} /><input type="hidden" name="dir" value="up" />
                  <button disabled={i === 0} title="Mover para cima" aria-label="Mover para cima" className={iconBtn}>↑</button>
                </form>
                <form action={moveIdeaAction}>
                  <input type="hidden" name="id" value={idea.id} /><input type="hidden" name="dir" value="down" />
                  <button disabled={i === list.length - 1} title="Mover para baixo" aria-label="Mover para baixo" className={iconBtn}>↓</button>
                </form>
                <Link href={`/app/publicacoes/nova?ideia=${idea.id}`} className="ml-1 rounded-lg px-2 py-1 text-xs font-semibold text-brand hover:bg-white/60">
                  Usar num post
                </Link>
                <form action={deleteIdeaAction} className="ml-auto">
                  <input type="hidden" name="id" value={idea.id} />
                  <button title="Apagar" aria-label="Apagar ideia" className={`${iconBtn} hover:text-red-600`}><IconTrash /></button>
                </form>
              </div></>}
            </li>
          );
        })}
      </ul>
    </>
  );
}
