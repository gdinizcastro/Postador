import Link from "next/link";
import { FEATURES, featureHref } from "@/components/site/features/catalog";
import { Reveal } from "@/components/site/features/Reveal";
import { SoonPill } from "@/components/site/features/SoonPill";
import { IconArrowRight } from "@/components/site/icons";
import { JsonLd } from "@/components/site/JsonLd";
import { breadcrumbLd } from "@/lib/structured-data";
import { networksText } from "@/lib/features";
import { TRIAL_DAYS } from "@/lib/plans";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Funcionalidades",
  description: `Tudo o que o Postador.site faz: publicar no ${networksText()}, calendário, métricas (Insights), mural de ideias, funções de IA, MCP e várias empresas no mesmo painel.`,
  path: "/funcionalidades",
});

export default function FuncionalidadesPage() {
  return (
    <>
      <JsonLd data={breadcrumbLd([{ name: "Funcionalidades", path: "/funcionalidades" }])} />
      <section className="bg-dots relative overflow-hidden text-white">
        <div aria-hidden className="pointer-events-none absolute -right-40 -top-56 size-[640px] rounded-full bg-[radial-gradient(circle,rgba(10,108,240,.45),rgba(10,108,240,0)_65%)]" />
        <div className="relative mx-auto max-w-4xl px-6 pb-20 pt-14 text-center md:pt-20">
          <p className="text-sm font-extrabold tracking-[.12em] text-brand-light">FUNCIONALIDADES</p>
          <h1 className="mt-4 text-4xl font-black leading-[1.05] tracking-tight md:text-6xl">Tudo para as suas redes sociais, <span className="text-brand-light">num lugar só.</span></h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-white/75">Publique, organize, acompanhe os resultados e deixe a IA ajudar. Conheça cada parte do Postador.site.</p>
        </div>
      </section>
      <section className="bg-white">
        <div className="mx-auto grid max-w-6xl gap-5 px-6 py-20 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f, i) => (
            <Reveal key={f.slug} delay={(i % 3) * 100} className={i === FEATURES.length - 1 && FEATURES.length % 3 === 1 ? "lg:col-start-2" : ""}>
              <Link href={featureHref(f.slug)} className="lift group flex h-full flex-col rounded-3xl p-8" style={{ background: f.bg }}>
                <span className="flex size-14 items-center justify-center rounded-2xl text-white transition-transform group-hover:-rotate-6 group-hover:scale-110" style={{ background: f.color }}><f.Icon className="size-7" /></span>
                <h2 className="mt-5 text-2xl font-extrabold">{f.label}{f.soon && <SoonPill className="ml-2.5 align-middle" />}</h2>
                <p className="mt-2 flex-1 leading-relaxed text-black/70">{f.short}</p>
                <span className="mt-5 font-bold text-brand">Saiba mais <IconArrowRight className="inline size-4 transition-transform group-hover:translate-x-1" /></span>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>
      <section className="bg-brand text-white">
        <div className="mx-auto max-w-4xl px-6 py-20 text-center">
          <h2 className="text-4xl font-black leading-tight tracking-tight md:text-5xl">Experimente tudo de graça.</h2>
          <p className="mt-4 text-lg text-white/85">{TRIAL_DAYS.PRO} dias grátis, sem cartão de crédito.</p>
          <Link href="/cadastrar" className="mt-9 inline-block rounded-2xl bg-white px-11 py-5 text-xl font-black tracking-wide text-brand shadow-[0_16px_40px_rgba(0,0,0,.25)] transition-transform hover:-translate-y-0.5 md:text-2xl">TESTE GRÁTIS</Link>
        </div>
      </section>
    </>
  );
}
