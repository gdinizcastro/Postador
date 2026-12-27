import Link from "next/link";
import { GUIDES, type GuidePath } from "@/components/site/guides";
import { IconArrowRight, IconCheck } from "@/components/site/icons";
import { JsonLd } from "@/components/site/JsonLd";
import { TRIAL_DAYS } from "@/lib/plans";
import { breadcrumbLd } from "@/lib/structured-data";

type Props = {
  path: GuidePath;
  eyebrow: string;
  title: React.ReactNode;
  lead: React.ReactNode;
  hero?: React.ReactNode;
  steps?: { title: string; items: { t: string; d: React.ReactNode }[] };
  children: React.ReactNode; // seções próprias da página (use GuideSection)
  faq: { q: string; a: string }[];
  closing: string;
};

export function GuideSection({ title, tone = "white", children }: { title: string; tone?: "white" | "gray"; children: React.ReactNode }) {
  return (
    <section className={tone === "white" ? "bg-white" : "bg-[#F2F5FA]"}>
      <div className="mx-auto max-w-4xl px-6 py-16 md:py-20">
        <h2 className="text-3xl font-black leading-tight tracking-tight md:text-4xl">{title}</h2>
        <div className="mt-6 space-y-4 text-lg leading-relaxed text-black/75 [&_a]:font-semibold [&_a]:text-brand [&_a]:underline">{children}</div>
      </div>
    </section>
  );
}

export function GuideList({ items }: { items: React.ReactNode[] }) {
  return (
    <ul className="space-y-3">
      {items.map((item, i) => (
        <li key={i} className="flex gap-3">
          <span className="mt-1 flex size-5.5 flex-none items-center justify-center rounded-full bg-[#E7F9EF] text-[#14915A]"><IconCheck className="size-3" /></span>
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

// Molde das páginas de busca (GUIDES): primeira dobra, passo a passo, seções, dúvidas e links para as outras.
export function GuidePage({ path, eyebrow, title, lead, hero, steps, children, faq, closing }: Props) {
  const me = GUIDES.find((g) => g.path === path)!;
  const others = [
    ...GUIDES.filter((g) => g.path !== path),
    { path: "/funcionalidades/mcp", label: "Agendar posts pelo ChatGPT e Claude", short: "Peça para a IA e ela agenda no Postador.site." },
    { path: "/precos", label: "Planos e preços", short: "Compare o plano Grátis e os planos pagos." },
  ];
  return (
    <>
      <JsonLd data={breadcrumbLd([{ name: me.label, path }])} />
      <section className="bg-dots relative overflow-hidden text-white">
        <div aria-hidden className="pointer-events-none absolute -left-40 -top-56 size-[620px] rounded-full bg-[radial-gradient(circle,rgba(10,108,240,.38),rgba(10,108,240,0)_65%)]" />
        <div className="relative mx-auto flex max-w-6xl flex-wrap items-center gap-x-12 gap-y-14 px-6 pb-24 pt-12 md:pt-16">
          <div className="min-w-0 flex-[1_1_440px]">
            <nav aria-label="Você está em" className="text-sm text-white/55">
              <Link href="/" className="hover:text-white">Início</Link> <span aria-hidden>/</span> <span className="text-white/80">{me.label}</span>
            </nav>
            <p className="mt-5 inline-flex rounded-full border border-white/15 bg-white/8 px-3.5 py-1.5 text-sm font-semibold text-white/85">{eyebrow}</p>
            <h1 className="mt-5 text-4xl font-black leading-[1.05] tracking-tight md:text-[3.4rem]">{title}</h1>
            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-white/75">{lead}</p>
            <div className="mt-8 flex flex-wrap items-center gap-5">
              <Link href="/cadastrar" className="cta anim-pulse rounded-2xl bg-brand px-9 py-4.5 text-xl font-black tracking-wide text-white hover:bg-brand-dark">TESTE GRÁTIS</Link>
              <Link href="/precos" className="font-semibold text-white/85 hover:text-white">Ver planos <IconArrowRight className="inline size-4" /></Link>
            </div>
            <p className="mt-5 flex items-center gap-2 text-[15px] text-white/70"><IconCheck className="size-4 text-go" /> {TRIAL_DAYS.PRO} dias grátis, sem cartão de crédito</p>
          </div>
          {hero && <div className="min-w-0 flex-[1_1_460px]">{hero}</div>}
        </div>
      </section>

      {steps && (
        <section className="bg-white">
          <div className="mx-auto max-w-6xl px-6 py-16 md:py-20">
            <h2 className="text-center text-3xl font-black tracking-tight md:text-4xl">{steps.title}</h2>
            <ol className="mt-12 grid gap-5 md:grid-cols-3">
              {steps.items.map((s, i) => (
                <li key={s.t} className="rounded-3xl border border-black/10 p-7">
                  <span className="flex size-11 items-center justify-center rounded-full bg-brand text-lg font-black text-white">{i + 1}</span>
                  <h3 className="mt-5 text-xl font-extrabold">{s.t}</h3>
                  <p className="mt-2 leading-relaxed text-black/70">{s.d}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}

      {children}

      <section className="bg-white">
        <div className="mx-auto max-w-3xl px-6 py-16 md:py-20">
          <h2 className="text-center text-3xl font-black tracking-tight">Perguntas frequentes</h2>
          <div className="mt-10 divide-y divide-black/10 rounded-3xl border border-black/10">
            {faq.map((f) => (
              <details key={f.q} className="group px-6 py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg font-bold">
                  {f.q}
                  <span className="text-2xl font-light text-brand transition-transform group-open:rotate-45" aria-hidden>+</span>
                </summary>
                <p className="mt-3 leading-relaxed text-black/70">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-[#F2F5FA]">
        <div className="mx-auto max-w-6xl px-6 py-16">
          <h2 className="text-center text-3xl font-black tracking-tight">Veja também</h2>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {others.map((g) => (
              <Link key={g.path} href={g.path} className="lift flex h-full flex-col rounded-3xl bg-white p-6">
                <span className="text-lg font-extrabold">{g.label}</span>
                <span className="mt-1.5 flex-1 text-[15px] leading-relaxed text-black/65">{g.short}</span>
                <span className="mt-4 text-sm font-bold text-brand">Abrir <IconArrowRight className="inline size-4" /></span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-brand text-white">
        <div className="mx-auto max-w-4xl px-6 py-20 text-center">
          <h2 className="text-4xl font-black leading-tight tracking-tight md:text-5xl">{closing}</h2>
          <p className="mt-4 text-lg text-white/85">Crie a conta em 1 minuto e teste grátis por {TRIAL_DAYS.PRO} dias, sem cartão.</p>
          <Link href="/cadastrar" className="mt-9 inline-block rounded-2xl bg-white px-11 py-5 text-xl font-black tracking-wide text-brand shadow-[0_16px_40px_rgba(0,0,0,.25)] transition-transform hover:-translate-y-0.5 md:text-2xl">TESTE GRÁTIS</Link>
        </div>
      </section>
    </>
  );
}
