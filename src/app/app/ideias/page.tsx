import { Flash } from "@/components/Flash";
import { IdeaBoard } from "@/components/ideas/IdeaBoard";
import { ColorChoice } from "@/components/ideas/notes";
import { IconPlus } from "@/components/site/icons";
import { IDEA_MAX_CHARS, listIdeas } from "@/lib/ideas";
import { requireActiveCompany } from "@/lib/session";
import { can } from "@/lib/team-shared";
import { createIdeaAction } from "./actions";

export const metadata = { title: "Mural de ideias" };

export default async function IdeiasPage({ searchParams }: PageProps<"/app/ideias">) {
  const { workspace, company, role } = await requireActiveCompany();
  const readOnly = !can(role, "publish");
  const sp = await searchParams;
  const ideas = await listIdeas(workspace.id, company.id);
  // A chave muda quando a lista muda no servidor (criar, editar, apagar): o mural recomeça dela.
  const boardKey = ideas.map((i) => `${i.id}:${i.updatedAt.getTime()}`).join();

  return (
    <div className="max-w-6xl">
      <h1 className="text-2xl font-black tracking-tight">Mural de ideias</h1>
      <p className="mt-1 text-sm text-black/60">
        Anote ideias de posts para <strong>{company.name}</strong>. Cada empresa tem o próprio mural; troque a empresa no menu.
      </p>
      <Flash ok={sp.ok} erro={sp.erro} />

      {!readOnly && <form action={createIdeaAction} className="mt-6 flex flex-col gap-3 rounded-2xl border border-black/10 bg-white p-5">
        <label htmlFor="idea-new" className="flex items-center gap-2 font-bold"><IconPlus className="size-4 text-brand" /> Nova ideia</label>
        <textarea id="idea-new" name="text" required maxLength={IDEA_MAX_CHARS} rows={3}
          placeholder="Ex.: vídeo mostrando o pão saindo do forno, sexta de manhã"
          className="w-full rounded-lg border border-black/15 px-3 py-2 outline-none focus:border-brand" />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <ColorChoice name="color" value="yellow" />
          <button className="rounded-xl bg-brand px-5 py-2 font-semibold text-white hover:bg-brand-dark">Colar no mural</button>
        </div>
      </form>}

      {ideas.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-dashed border-black/15 bg-white p-8 text-center text-sm text-black/60">
          O mural está vazio.{readOnly ? "" : " Escreva a primeira ideia acima."}
        </p>
      ) : (
        <IdeaBoard key={boardKey} readOnly={readOnly} ideas={ideas.map((i) => ({ id: i.id, text: i.text, color: i.color }))} />
      )}
    </div>
  );
}
