import Link from "next/link";
import { IconArrowRight, IconCheck } from "@/components/site/icons";
import { JsonLd } from "@/components/site/JsonLd";
import { TRIAL_DAYS } from "@/lib/plans";
import { breadcrumbLd } from "@/lib/structured-data";
import { FEATURES, featureHref, type FeatureSlug } from "./catalog";
import { Reveal } from "./Reveal";
import { SoonPill } from "./SoonPill";

export type FeatureBlock = {
  kicker: string;
  title: string;
  text: React.ReactNode;
  bullets?: string[];
  visual: React.ReactNode;
};

type Props = {
  slug: FeatureSlug;
  eyebrow: string;
  title: React.ReactNode;
  lead: React.ReactNode;
  hero: React.ReactNode;
  badge?: string; // ex.: "Disponível no Pro + IA"
  action?: React.ReactNode; // botão extra na primeira dobra (ex.: baixar o app)
  blocks: FeatureBlock[];
  steps?: { t: string; d: string }[];
  faq?: { q: string; a: string }[];
  closing: string;
};

// Molde das páginas de funcionalidades: primeira dobra escura com ilustração animada, blocos alternados
// (texto + ilustração), passos, dúvidas, outras funcionalidades e chamada final.
export function FeaturePage({ slug, eyebrow, title, lead, hero, badge, action, blocks, steps, faq, closing }: Props) {
  const me = FEATURES.find((f) => f.slug === slug)!;
  const others = FEATURES.filter((f) => f.slug !== slug);
  return (
    <>
      <JsonLd data={breadcrumbLd([{ name: "Funcionalidades", path: "/funcionalidades" }, { name: me.label, path: featureHref(slug) }])} />
      <section className="bg-dots relative overflow-hidden text-white">
        <div aria-hidden className="pointer-events-none absolute -left-40 -top-56 size-[620px] rounded-full bg-[radial-gradient(circle,rgba(10,108,240,.38),rgba(10,108,240,0)_65%)]" />
        <div className="relative mx-auto flex max-w-6xl flex-wrap items-center gap-x-12 gap-y-14 px-6 pb-24 pt-12 md:pt-16">
          <div className="min-w-0 flex-[1_1_440px]">
            <nav aria-label="Você está em" className="text-sm text-white/55">
              <Link href="/funcionalidades" className="hover:text-white">Funcionalidades</Link> <span aria-hidden>/</span> <span className="text-white/80">{me.label}</span>
            </nav>
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/8 px-3.5 py-1.5 text-sm font-semibold text-white/85">
                <span className="flex size-6 items-center justify-center rounded-full text-white" style={{ background: me.color === "#1F2328" ? "#0A6CF0" : me.color }}><me.Icon className="size-3.5" /></span>
                {eyebrow}
              </p>
              {me.soon && <SoonPill className="px-3.5 py-2 text-sm" />}
            </div>
            <h1 className="mt-5 text-4xl font-black leading-[1.05] tracking-tight md:text-[3.4rem]">{title}</h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/75">{lead}</p>
            {action && <div className="mt-8">{action}</div>}
            {badge && <p className="mt-5 inline-block rounded-lg bg-[#2A2350] px-3 py-1.5 text-sm font-bold text-[#C3B5FD]">{badge}</p>}
            <div className="mt-8 flex flex-wrap items-center gap-5">
              <Link href="/cadastrar" className="cta anim-pulse rounded-2xl bg-brand px-9 py-4.5 text-xl font-black tracking-wide text-white hover:bg-brand-dark">TESTE GRÁTIS</Link>
              <Link href="/precos" className="font-semibold text-white/85 hover:text-white">Ver planos <IconArrowRight className="inline size-4" /></Link>
            </div>
            <p className="mt-5 flex items-center gap-2 text-[15px] text-white/70"><IconCheck className="size-4 text-go" /> {TRIAL_DAYS.PRO} dias grátis, sem cartão de crédito</p>
          </div>
          <div className="min-w-0 flex-[1_1_460px]">{hero}</div>
        </div>
      </section>

      {blocks.map((b, i) => (
        <section key={b.title} className={i % 2 === 0 ? "bg-white" : "bg-[#F2F5FA]"}>
          <div className={`mx-auto flex max-w-6xl flex-wrap items-center gap-x-16 gap-y-10 px-6 py-20 md:py-24 ${i % 2 === 1 ? "md:flex-row-reverse" : ""}`}>
            <Reveal className="min-w-0 flex-[1_1_400px]">
              <p className="text-sm font-extrabold tracking-[.12em]" style={{ color: me.color === "#C99A00" ? "#A07A00" : me.color === "#1F2328" ? "#0A6CF0" : me.color }}>{b.kicker.toUpperCase()}</p>
              <h2 className="mt-3 text-3xl font-black leading-tight tracking-tight md:text-4xl">{b.title}</h2>
              <div className="mt-4 text-lg leading-relaxed text-black/70">{b.text}</div>
              {b.bullets && (
                <ul className="mt-6 space-y-3">
                  {b.bullets.map((t) => (
                    <li key={t} className="flex gap-3 text-black/80">
                      <span className="mt-0.5 flex size-5.5 flex-none items-center justify-center rounded-full bg-[#E7F9EF] text-[#14915A]"><IconCheck className="size-3" /></span>
                      {t}
                    </li>
                  ))}
                </ul>
              )}
            </Reveal>
            <Reveal className="min-w-0 flex-[1_1_440px]" delay={120}>{b.visual}</Reveal>
          </div>
        </section>
      ))}

      {steps && (
        <section className="bg-night text-white">
          <div className="mx-auto max-w-6xl px-6 py-20">
            <h2 className="text-center text-3xl font-black tracking-tight md:text-4xl">{me.soon ? "Como vai funcionar" : "Como usar"}</h2>
            <ol className="mt-12 grid gap-5 md:grid-cols-3">
              {steps.map((s, i) => (
                <li key={s.t}>
                  <Reveal delay={i * 120} className="h-full rounded-3xl border border-white/10 bg-white/[.04] p-7">
                    <span className="flex size-11 items-center justify-center rounded-full bg-brand text-lg font-black">{i + 1}</span>
                    <h3 className="mt-5 text-xl font-extrabold">{s.t}</h3>
                    <p className="mt-2 leading-relaxed text-white/70">{s.d}</p>
                  </Reveal>
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}

      {faq && (
        <section className="bg-white">
          <div className="mx-auto max-w-3xl px-6 py-20">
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
      )}

      <section className="bg-[#F2F5FA]">
        <div className="mx-auto max-w-6xl px-6 py-20">
          <h2 className="text-center text-3xl font-black tracking-tight">Conheça também</h2>
          <div className={`mt-10 grid gap-4 sm:grid-cols-2 ${others.length > 5 ? "lg:grid-cols-3" : "lg:grid-cols-5"}`}>
            {others.map((f, i) => (
              <Reveal key={f.slug} delay={i * 80}>
                <Link href={featureHref(f.slug)} className="lift group flex h-full flex-col rounded-3xl bg-white p-6">
                  <span className="flex size-12 items-center justify-center rounded-2xl text-white" style={{ background: f.color }}><f.Icon className="size-6" /></span>
                  <span className="mt-4 text-lg font-extrabold">{f.label}{f.soon && <SoonPill className="ml-2" />}</span>
                  <span className="mt-1.5 flex-1 text-[15px] leading-relaxed text-black/65">{f.short}</span>
                  <span className="mt-4 text-sm font-bold text-brand">Saiba mais <IconArrowRight className="inline size-4 transition-transform group-hover:translate-x-1" /></span>
                </Link>
              </Reveal>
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
