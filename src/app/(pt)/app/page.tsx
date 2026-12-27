import Link from "next/link";
import { ConfirmBanner } from "@/components/posts/ConfirmBanner";
import { Flash } from "@/components/Flash";
import { IconAlert, IconCalendar, IconCheck, IconPlane, IconSparkle } from "@/components/site/icons";
import { aiUsageThisMonth } from "@/lib/ai-captions";
import { listAccounts } from "@/lib/companies";
import { db } from "@/lib/db";
import { APP_TIMEZONE, PLATFORM_LABEL } from "@/lib/format";
import { PlatformIcon } from "@/components/PlatformIcon";
import { countOpenPosts, OPEN_POST_STATUSES } from "@/lib/limits";
import { limitsOf } from "@/lib/plans";
import { companyWhere, getActiveCompany, requireWorkspace } from "@/lib/session";

export const metadata = { title: "Painel" };

// Data no fuso do Brasil, no formato AAAA-MM-DD (para agrupar por dia).
const dayKey = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: APP_TIMEZONE });
const hourBR = () => Number(new Date().toLocaleString("en-US", { timeZone: APP_TIMEZONE, hour: "numeric", hour12: false })) % 24;
const fmtWhen = (d: Date) => {
  const today = dayKey(new Date());
  const time = d.toLocaleTimeString("pt-BR", { timeZone: APP_TIMEZONE, hour: "2-digit", minute: "2-digit" });
  if (dayKey(d) === today) return `Hoje ${time}`;
  if (dayKey(d) === dayKey(new Date(Date.now() + 86_400_000))) return `Amanhã ${time}`;
  const wd = d.toLocaleDateString("pt-BR", { timeZone: APP_TIMEZONE, weekday: "short" }).replace(".", "");
  return `${wd.charAt(0).toUpperCase()}${wd.slice(1)} ${d.toLocaleDateString("pt-BR", { timeZone: APP_TIMEZONE, day: "2-digit" })} ${time}`;
};

function monthStartBR() {
  const [y, m] = dayKey(new Date()).split("-");
  return new Date(`${y}-${m}-01T03:00:00Z`); // meia-noite em Brasília
}

export default async function Dashboard({ searchParams }: PageProps<"/app">) {
  const sp = await searchParams;
  const ctx = await requireWorkspace();
  const { user, workspace } = ctx;
  const plan = limitsOf(workspace);
  const company = await getActiveCompany(ctx);
  const inWorkspace = { company: companyWhere(ctx) };
  const now = new Date();
  const weekEnd = new Date(now.getTime() + 8 * 86_400_000);

  const [scheduled, publishedMonth, failed, ai, accounts, upcoming, week] = await Promise.all([
    countOpenPosts(workspace.id),
    db.postTarget.count({ where: { post: inWorkspace, status: "PUBLISHED", publishedAt: { gte: monthStartBR() } } }),
    db.postTarget.count({ where: { post: inWorkspace, status: "FAILED" } }),
    aiUsageThisMonth(workspace.id),
    company ? listAccounts(workspace.id, company.id) : Promise.resolve([]),
    company
      ? db.post.findMany({
          where: { companyId: company.id, status: { in: [...OPEN_POST_STATUSES] } },
          orderBy: { scheduledAt: "asc" },
          take: 5,
          select: { id: true, caption: true, scheduledAt: true, status: true, targets: { select: { socialAccount: { select: { platform: true } } } } },
        })
      : Promise.resolve([]),
    company
      ? db.post.findMany({
          where: { companyId: company.id, scheduledAt: { gte: new Date(now.getTime() - 86_400_000), lt: weekEnd } },
          select: { scheduledAt: true, targets: { select: { socialAccount: { select: { platform: true } } } } },
        })
      : Promise.resolve([]),
  ]);

  // Próximos 7 dias, começando hoje, com as redes de cada post do dia.
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now.getTime() + i * 86_400_000);
    const key = dayKey(d);
    const platforms = week.filter((p) => dayKey(p.scheduledAt) === key).flatMap((p) => p.targets.map((t) => t.socialAccount.platform));
    return {
      key,
      label: i === 0 ? "HOJE" : d.toLocaleDateString("pt-BR", { timeZone: APP_TIMEZONE, weekday: "short" }).replace(".", "").toUpperCase(),
      num: d.toLocaleDateString("pt-BR", { timeZone: APP_TIMEZONE, day: "2-digit" }),
      platforms,
    };
  });
  const todayCount = week.filter((p) => dayKey(p.scheduledAt) === days[0].key && p.scheduledAt >= now).length;

  const h = hourBR();
  const hello = h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
  const firstName = (user.name || "").split(" ")[0];
  const dateLine = now.toLocaleDateString("pt-BR", { timeZone: APP_TIMEZONE, weekday: "long", day: "numeric", month: "long" });
  const limited = Number.isFinite(plan.maxScheduledAtOnce);

  const stats = [
    { label: "Agendadas", value: limited ? `${scheduled} / ${plan.maxScheduledAtOnce}` : String(scheduled), note: limited ? "vagas do plano em uso" : "sem limite no seu plano", Icon: IconCalendar, color: "#0A6CF0", bg: "#EEF5FF", noteColor: "#0857C3", href: "/app/publicacoes" },
    { label: "Publicadas no mês", value: String(publishedMonth), note: "em todas as redes", Icon: IconCheck, color: "#14915A", bg: "#ECF9F2", noteColor: "#14915A", href: "/app/publicacoes?aba=publicadas" },
    { label: "Com erro", value: String(failed), note: failed ? "Ver e tentar de novo" : "Tudo certo", Icon: IconAlert, color: failed ? "#E5484D" : "#9AA3AF", bg: failed ? "#FFF0F0" : "#F1F2F4", noteColor: failed ? "#B42318" : "#5E6673", href: "/app/publicacoes?aba=erros" },
    { label: "Legendas com IA", value: ai.limit ? `${ai.used} / ${ai.limit}` : "—", note: ai.limit ? "usadas neste mês" : "nos planos pagos", Icon: IconSparkle, color: "#7A5AF8", bg: "#F4F1FF", noteColor: "#6941C6", href: "/app/publicacoes/nova" },
  ];

  return (
    <div className="space-y-5">
      {(sp.ok || sp.erro) && <div className="-mt-4"><Flash ok={sp.ok} erro={sp.erro} /></div>}
      <ConfirmBanner ctx={ctx} />
      {/* Boas-vindas */}
      <section className="bg-dots relative overflow-hidden rounded-3xl px-7 py-7 text-white md:px-8">
        <div aria-hidden className="pointer-events-none absolute -right-28 -top-52 size-[420px] rounded-full bg-[radial-gradient(circle,rgba(10,108,240,.5),rgba(10,108,240,0)_65%)]" />
        <div className="relative flex flex-wrap items-center justify-between gap-6">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#8DB8FA]">{company ? `${company.name} · ` : ""}{dateLine}</p>
            <h1 className="mt-1.5 text-3xl font-black tracking-tight">{hello}{firstName ? `, ${firstName}` : ""}!</h1>
            <p className="mt-2 text-white/70">
              {todayCount > 0 ? <>Você tem <strong className="text-white">{todayCount} {todayCount === 1 ? "post saindo" : "posts saindo"} hoje</strong>.</> : "Nenhum post para hoje ainda."}
              {failed > 0 && <> {failed === 1 ? "1 publicação precisa" : `${failed} publicações precisam`} de atenção.</>}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/app/publicacoes/nova" className="cta anim-pulse inline-flex items-center gap-2.5 rounded-2xl bg-brand px-6 py-4 text-[17px] font-extrabold text-white hover:bg-brand-dark">
              <IconPlane className="size-5" /> Nova publicação
            </Link>
            <Link href="/app/calendario" className="rounded-2xl border border-white/20 bg-white/10 px-5 py-4 font-bold text-white hover:bg-white/15">Ver calendário</Link>
          </div>
        </div>
      </section>

      {/* Números */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(({ label, value, note, Icon, color, bg, noteColor, href }) => (
          <Link key={label} href={href} className="lift flex items-start gap-3.5 rounded-2xl p-5" style={{ background: bg }}>
            <span className="flex size-11 flex-none items-center justify-center rounded-xl text-white" style={{ background: color }}><Icon className="size-5" /></span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-black/70">{label}</span>
              <span className="mt-0.5 block text-3xl font-black">{value}</span>
              <span className="mt-0.5 block text-[13px] font-semibold" style={{ color: noteColor }}>{note}</span>
            </span>
          </Link>
        ))}
      </div>

      {/* Semana */}
      {company && (
        <section className="rounded-2xl border border-black/10 bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold">Sua semana</h2>
            <Link href="/app/calendario" className="text-sm font-semibold">Abrir calendário</Link>
          </div>
          <div className="mt-3.5 grid grid-cols-4 gap-2.5 sm:grid-cols-7">
            {days.map((d, i) => (
              <div key={d.key} className={`min-h-24 rounded-2xl border-2 p-2.5 ${i === 0 ? "border-brand bg-[#F0F6FF]" : "border-black/8 bg-white"}`}>
                <p className="text-xs font-bold text-black/55">{d.label}</p>
                <p className="text-xl font-black">{d.num}</p>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {d.platforms.slice(0, 8).map((p, j) => (
                    <PlatformIcon key={j} platform={p} size="xs" className="size-5.5!" />
                  ))}
                  {d.platforms.length > 8 && <span className="text-xs font-bold text-black/50">+{d.platforms.length - 8}</span>}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="flex flex-wrap gap-5">
        {/* Próximas publicações */}
        <section className="min-w-0 flex-[2_1_460px] rounded-2xl border border-black/10 bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold">Próximas publicações</h2>
            <Link href="/app/publicacoes" className="text-sm font-semibold">Ver todas</Link>
          </div>
          {upcoming.length === 0 ? (
            <div className="mt-4 rounded-xl bg-paper p-6 text-center">
              <p className="text-black/65">{company ? "Nada agendado por enquanto." : "Crie sua primeira empresa para começar."}</p>
              <Link href={company ? "/app/publicacoes/nova" : "/app/empresas"} className="cta mt-3 inline-block rounded-xl bg-brand px-5 py-2.5 font-bold text-white hover:bg-brand-dark">
                {company ? "Agendar a primeira" : "Criar empresa"}
              </Link>
            </div>
          ) : (
            <ul className="mt-2">
              {upcoming.map((p) => {
                const nets = [...new Set(p.targets.map((t) => t.socialAccount.platform))];
                return (
                  <li key={p.id} className="flex items-center gap-3.5 border-t border-black/6 py-3 first:border-t-0">
                    <span className="flex -space-x-1.5">
                      {nets.slice(0, 3).map((n) => (
                        <PlatformIcon key={n} platform={n} size="sm" className="size-8! ring-2 ring-white" />
                      ))}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-medium">{p.caption || "Sem legenda"}</span>
                      <span className="block truncate text-[13px] text-black/55">{nets.map((n) => PLATFORM_LABEL[n]).join(" · ")}</span>
                    </span>
                    <span className={`hidden rounded-full px-2.5 py-1 text-xs font-bold sm:inline ${p.status === "PUBLISHING" ? "bg-[#FFF6E0] text-[#8A5A00]" : "bg-brand-soft text-brand-dark"}`}>
                      {p.status === "PUBLISHING" ? "Publicando" : "Agendada"}
                    </span>
                    <span className="flex-none text-right text-sm text-black/70 sm:w-28">{fmtWhen(p.scheduledAt)}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Contas conectadas */}
        <section className="min-w-0 flex-[1_1_260px] rounded-2xl border border-black/10 bg-white p-5">
          <h2 className="text-lg font-extrabold">Contas conectadas</h2>
          <ul className="mt-3 space-y-2.5">
            {accounts.map((a) => (
              <li key={a.id} className="flex items-center gap-3 rounded-xl border border-black/6 px-3 py-2.5">
                <PlatformIcon platform={a.platform} size="md" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{a.name}</span>
                  <span className="block text-xs text-black/55">{PLATFORM_LABEL[a.platform]}</span>
                </span>
                <span className="size-2 rounded-full bg-[#1E9E5A]" aria-label="Conectada" />
              </li>
            ))}
          </ul>
          <Link href="/app/contas" className="mt-3.5 block rounded-xl border border-dashed border-black/25 py-2.5 text-center text-sm font-semibold text-ink hover:border-brand hover:text-brand">
            + Conectar rede
          </Link>
        </section>
      </div>
    </div>
  );
}
