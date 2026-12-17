import Link from "next/link";
import { Flash } from "@/components/Flash";
import { IconPlus, IconTrash } from "@/components/site/icons";
import { IDEA_COLORS, IDEA_MAX_CHARS, listIdeas, type IdeaColor } from "@/lib/ideas";
import { requireActiveCompany } from "@/lib/session";
import { createIdeaAction, deleteIdeaAction, moveIdeaAction, updateIdeaAction } from "./actions";

export const metadata = { title: "Mural de ideias" };

const NOTE: Record<IdeaColor, { bg: string; dot: string; label: string }> = {
  yellow: { bg: "bg-[#FFF4B8]", dot: "bg-[#FFE066]", label: "Amarelo" },
  pink: { bg: "bg-[#FFD9E6]", dot: "bg-[#FF9EBF]", label: "Rosa" },
  blue: { bg: "bg-[#D6E9FF]", dot: "bg-[#8EC1FF]", label: "Azul" },
  green: { bg: "bg-[#D5F5E0]", dot: "bg-[#86E0A6]", label: "Verde" },
};
const noteOf = (c: string) => NOTE[(IDEA_COLORS as readonly string[]).includes(c) ? (c as IdeaColor) : "yellow"];
const iconBtn = "flex size-8 items-center justify-center rounded-lg text-black/55 hover:bg-black/10 hover:text-black disabled:opacity-25 disabled:hover:bg-transparent";

function ColorChoice({ name, value }: { name: string; value: string }) {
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

export default async function IdeiasPage({ searchParams }: PageProps<"/app/ideias">) {
  const { workspace, company } = await requireActiveCompany();
  const sp = await searchParams;
  const ideas = await listIdeas(workspace.id, company.id);

  return (
    <div className="max-w-6xl">
      <h1 className="text-2xl font-black tracking-tight">Mural de ideias</h1>
      <p className="mt-1 text-sm text-black/60">
        Anote ideias de posts para <strong>{company.name}</strong>. Cada empresa tem o próprio mural; troque a empresa no menu.
      </p>
      <Flash ok={sp.ok} erro={sp.erro} />

      <form action={createIdeaAction} className="mt-6 flex flex-col gap-3 rounded-2xl border border-black/10 bg-white p-5">
        <label htmlFor="idea-new" className="flex items-center gap-2 font-bold"><IconPlus className="size-4 text-brand" /> Nova ideia</label>
        <textarea id="idea-new" name="text" required maxLength={IDEA_MAX_CHARS} rows={3}
          placeholder="Ex.: vídeo mostrando o pão saindo do forno, sexta de manhã"
          className="w-full rounded-lg border border-black/15 px-3 py-2 outline-none focus:border-brand" />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <ColorChoice name="color" value="yellow" />
          <button className="rounded-xl bg-brand px-5 py-2 font-semibold text-white hover:bg-brand-dark">Colar no mural</button>
        </div>
      </form>

      {ideas.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-dashed border-black/15 bg-white p-8 text-center text-sm text-black/60">
          O mural está vazio. Escreva a primeira ideia acima.
        </p>
      ) : (
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {ideas.map((idea, i) => {
            const note = noteOf(idea.color);
            return (
              <li key={idea.id} className={`flex min-h-44 flex-col rounded-md p-4 shadow-[0_8px_18px_rgba(0,0,0,.12)] ${note.bg} ${i % 2 ? "rotate-[0.6deg]" : "-rotate-[0.6deg]"}`}>
                <p className="flex-1 whitespace-pre-wrap break-words text-[15px] leading-snug text-ink">{idea.text}</p>

                <details className="mt-3 group">
                  <summary className="cursor-pointer list-none text-xs font-semibold text-black/55 hover:text-black">Editar</summary>
                  <form action={updateIdeaAction} className="mt-2 flex flex-col gap-2">
                    <input type="hidden" name="id" value={idea.id} />
                    <textarea name="text" required maxLength={IDEA_MAX_CHARS} rows={4} defaultValue={idea.text} aria-label="Texto da ideia"
                      className="w-full rounded-md border border-black/15 bg-white/70 px-2 py-1.5 text-sm outline-none focus:border-brand" />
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
                    <button disabled={i === ideas.length - 1} title="Mover para baixo" aria-label="Mover para baixo" className={iconBtn}>↓</button>
                  </form>
                  <Link href={`/app/publicacoes/nova?ideia=${idea.id}`} className="ml-1 rounded-lg px-2 py-1 text-xs font-semibold text-brand hover:bg-white/60">
                    Usar num post
                  </Link>
                  <form action={deleteIdeaAction} className="ml-auto">
                    <input type="hidden" name="id" value={idea.id} />
                    <button title="Apagar" aria-label="Apagar ideia" className={`${iconBtn} hover:text-red-600`}><IconTrash /></button>
                  </form>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
