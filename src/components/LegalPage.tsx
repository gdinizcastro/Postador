import { AppIcon } from "@/components/Logo";
import { LEGAL } from "@/lib/legal";

export function LegalPage({ title, updated = true, children }: { title: string; updated?: boolean; children: React.ReactNode }) {
  return (
    <article className="mx-auto max-w-3xl px-6 py-14 leading-relaxed text-black/80 [&_h2]:mt-10 [&_h2]:mb-3 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-ink [&_p]:mb-4 [&_ul]:mb-4 [&_ul]:list-disc [&_ul]:pl-6 [&_li]:mb-1.5 [&_a]:text-brand [&_a]:underline">
      <div className="mb-6 flex items-center gap-3">
        <AppIcon size={72} />
        <span className="text-xl font-semibold text-ink">{LEGAL.product}</span>
      </div>
      <h1 className="text-4xl font-bold text-ink">{title}</h1>
      {updated && <p className="mt-2 text-sm text-black/50">Última atualização: {LEGAL.updatedAt}</p>}
      <div className="mt-8">{children}</div>
    </article>
  );
}
