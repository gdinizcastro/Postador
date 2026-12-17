import { Flash } from "@/components/Flash";
import { systemStats } from "@/lib/admin";
import { requireAdmin } from "@/lib/admin-session";
import { formatDateTime } from "@/lib/format";
import { formatBRL } from "@/lib/plans";

export const metadata = { title: "Visão geral" };
export const dynamic = "force-dynamic";

const gb = (b: number) => `${(b / 1024 ** 3).toFixed(1)} GB`;
const mb = (b: number) => (b >= 1024 ** 3 ? gb(b) : `${(b / 1024 ** 2).toFixed(0)} MB`);
const pct = (used: number, total: number) => (total ? Math.round((used / total) * 100) : 0);

function Card({ label, value, hint }: { label: string; value: React.ReactNode; hint?: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-black/10 bg-white p-5">
      <p className="text-sm text-black/55">{label}</p>
      <p className="mt-1 text-3xl font-bold tracking-tight">{value}</p>
      {hint && <p className="mt-1 text-xs text-black/50">{hint}</p>}
    </div>
  );
}

function Bar({ label, used, total, detail }: { label: string; used: number; total: number; detail: string }) {
  const p = pct(used, total);
  return (
    <div>
      <div className="flex justify-between text-sm"><span>{label}</span><span className="text-black/55">{detail}</span></div>
      <div className="mt-1.5 h-2 rounded-full bg-black/10">
        <div className={`h-2 rounded-full ${p > 85 ? "bg-red-500" : p > 65 ? "bg-amber-500" : "bg-brand"}`} style={{ width: `${p}%` }} />
      </div>
    </div>
  );
}

export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  await requireAdmin();
  const { ok } = await searchParams;
  const s = await systemStats();
  const memUsed = s.server.memTotal - s.server.memFree;
  const days = Math.floor(s.server.uptime / 86400);
  return (
    <div>
      <h1 className="text-2xl font-bold">Visão geral</h1>
      <Flash ok={ok} />

      <section className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card label="Usuários" value={s.users.total} hint={`+${s.users.last7} em 7 dias · +${s.users.last30} em 30 dias`} />
        <Card label="Clientes no Pro" value={s.paying.pro} hint={`${s.paying.card} no cartão · receita estimada ${formatBRL(s.paying.mrr)}/mês`} />
        <Card label="Em teste grátis" value={s.plans.TRIAL ?? 0} hint={`${s.plans.INACTIVE ?? 0} sem plano · ${s.users.banned} desativado(s)`} />
        <Card label="Posts nos últimos 30 dias" value={Object.values(s.posts30).reduce((a, b) => a + b, 0)}
          hint={`${s.posts30.DONE ?? 0} publicados · ${(s.posts30.FAILED ?? 0) + (s.posts30.PARTIAL ?? 0)} com erro · ${s.posts30.SCHEDULED ?? 0} agendados`} />
      </section>

      <section className="mt-6 grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-black/10 bg-white p-5">
          <h2 className="font-semibold">Servidor do site</h2>
          <div className="mt-4 flex flex-col gap-4">
            <Bar label="Memória" used={memUsed} total={s.server.memTotal} detail={`${mb(memUsed)} de ${mb(s.server.memTotal)}`} />
            {s.server.disk && (
              <Bar label="Disco" used={s.server.disk.total - s.server.disk.free} total={s.server.disk.total}
                detail={`${gb(s.server.disk.free)} livres de ${gb(s.server.disk.total)}`} />
            )}
            <Bar label="Processador (média de 5 min)" used={s.server.load[1]} total={s.server.cpus}
              detail={`${s.server.load[1].toFixed(2)} de ${s.server.cpus} núcleo(s)`} />
          </div>
          <dl className="mt-5 grid grid-cols-2 gap-y-2 text-sm">
            <dt className="text-black/55">Ligado há</dt><dd>{days} dia(s)</dd>
            <dt className="text-black/55">Banco de dados</dt><dd>{mb(s.server.dbBytes)}</dd>
            <dt className="text-black/55">Mídias guardadas</dt><dd>{s.media.files} arquivo(s), {mb(s.media.bytes)}</dd>
            <dt className="text-black/55">Memória deste processo</dt><dd>{mb(s.server.processMem)}</dd>
          </dl>
        </div>
        <div className="rounded-2xl border border-black/10 bg-white p-5">
          <h2 className="font-semibold">Fila de publicação</h2>
          {s.queue ? (
            <dl className="mt-4 grid grid-cols-2 gap-y-2 text-sm">
              <dt className="text-black/55">Agendados (aguardando a hora)</dt><dd>{s.queue.delayed ?? 0}</dd>
              <dt className="text-black/55">Prontos para publicar</dt><dd>{s.queue.waiting ?? 0}</dd>
              <dt className="text-black/55">Publicando agora</dt><dd>{s.queue.active ?? 0}</dd>
              <dt className="text-black/55">Falharam na fila</dt><dd>{s.queue.failed ?? 0}</dd>
            </dl>
          ) : <p className="mt-4 text-sm text-red-600">Não foi possível ler a fila (Redis).</p>}
          <h2 className="mt-6 font-semibold">Últimas ações no painel</h2>
          <ul className="mt-3 flex flex-col gap-1.5 text-sm">
            {s.recentLogs.length === 0 && <li className="text-black/50">Nenhuma ainda.</li>}
            {s.recentLogs.map((l) => (
              <li key={l.id} className="flex justify-between gap-3">
                <span className="truncate">{l.action}{l.detail ? `: ${l.detail}` : ""}</span>
                <span className="flex-none text-black/45">{formatDateTime(l.createdAt)}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <p className="mt-4 text-xs text-black/45">Os números do servidor são do VPS do site. O servidor de arquivos tem 340 GB reservados para as mídias.</p>
    </div>
  );
}
