import { Flash } from "@/components/Flash";
import Link from "next/link";
import { HEAVY, heavyUsage, systemStats } from "@/lib/admin";
import { requireAdmin } from "@/lib/admin-session";
import { formatDateTime } from "@/lib/format";
import { formatBRL } from "@/lib/plans";
import { fetchStorageStatus } from "@/lib/storage-status";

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
  const [s, storage, heavy] = await Promise.all([systemStats(), fetchStorageStatus(), heavyUsage()]);
  const alerts = heavy.filter((h) => h.score >= 1);
  const memUsed = s.server.memTotal - s.server.memFree;
  const days = Math.floor(s.server.uptime / 86400);
  return (
    <div>
      <h1 className="text-2xl font-bold">Visão geral</h1>
      <Flash ok={ok} />

      <section className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card label="Usuários" value={s.users.total} hint={`+${s.users.last7} em 7 dias · +${s.users.last30} em 30 dias`} />
        <Card label="Clientes pagantes" value={s.paying.pro} hint={`${s.paying.proAi} no Pro + IA · ${s.paying.agency} no Agência · ${s.paying.card} no cartão · receita estimada ${formatBRL(s.paying.mrr)}/mês`} />
        <Card label="Em teste grátis" value={s.plans.TRIAL ?? 0} hint={`${s.plans.FREE ?? 0} no Grátis · ${s.plans.INACTIVE ?? 0} sem plano · ${s.users.banned} suspenso(s)`} />
        <Card label="Posts nos últimos 30 dias" value={Object.values(s.posts30).reduce((a, b) => a + b, 0)}
          hint={`${s.posts30.DONE ?? 0} publicados · ${(s.posts30.FAILED ?? 0) + (s.posts30.PARTIAL ?? 0)} com erro · ${s.posts30.SCHEDULED ?? 0} agendados`} />
      </section>

      {alerts.length > 0 && (
        <p role="alert" className="mt-6 rounded-xl bg-red-50 p-3 text-sm text-red-800">
          {alerts.length === 1 ? "1 conta passou" : `${alerts.length} contas passaram`} do limite de uso pesado nos últimos 30 dias. Veja em &quot;Contas que mais usam&quot; abaixo.
        </p>
      )}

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
      <section className="mt-6 rounded-2xl border border-black/10 bg-white p-5">
        <h2 className="font-semibold">Contas que mais usam (últimos 30 dias)</h2>
        <p className="mt-1 text-xs text-black/50">
          A barra mostra o quanto a conta chegou perto do limite de uso pesado (vermelha = passou). Limites: {HEAVY.posts30} publicações por rede,
          {" "}{gb(HEAVY.upload30)} enviados, {gb(HEAVY.stored)} guardados, {HEAVY.ai30} legendas com IA. Nada é bloqueado automaticamente.
        </p>
        {heavy.length === 0 ? <p className="mt-4 text-sm text-black/50">Nenhum uso ainda.</p> : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="text-left text-xs text-black/50">
                <tr><th className="py-1.5 font-medium">Conta</th><th className="font-medium">Uso</th><th className="font-medium">Publicações</th><th className="font-medium">Enviado</th><th className="font-medium">Guardado</th><th className="font-medium">IA</th><th className="font-medium">Empresas</th></tr>
              </thead>
              <tbody>
                {heavy.map((h) => {
                  const p = Math.min(100, Math.round(h.score * 100));
                  const over = (v: number, lim: number) => (v >= lim ? "font-semibold text-red-700" : "");
                  return (
                    <tr key={h.workspaceId} className="border-t border-black/5">
                      <td className="max-w-56 truncate py-2 pr-3">
                        {h.userId ? <Link href={`/admin/usuarios/${h.userId}`} className="text-brand hover:underline">{h.email}</Link> : "(sem dono)"}
                        <span className="ml-1.5 text-xs text-black/45">{s.planLabels[h.plan] ?? h.plan}{h.banned ? " · suspensa" : ""}</span>
                      </td>
                      <td className="w-40 pr-3">
                        <div className="h-2 rounded-full bg-black/10">
                          <div className={`h-2 rounded-full ${h.score >= 1 ? "bg-red-500" : h.score >= 0.7 ? "bg-amber-500" : "bg-brand"}`} style={{ width: `${Math.max(p, 2)}%` }} />
                        </div>
                        <span className="text-xs text-black/50">{Math.round(h.score * 100)}% do limite</span>
                      </td>
                      <td className={over(h.posts30, HEAVY.posts30)}>{h.posts30}</td>
                      <td className={over(h.upload30, HEAVY.upload30)}>{mb(h.upload30)}</td>
                      <td className={over(h.stored, HEAVY.stored)}>{mb(h.stored)}</td>
                      <td className={over(h.ai30, HEAVY.ai30)}>{h.ai30}</td>
                      <td>{h.companies}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="mt-6 rounded-2xl border border-black/10 bg-white p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-semibold">Servidor de arquivos</h2>
          {storage?.ok && (
            <span className={`text-xs ${storage.stale ? "font-semibold text-red-600" : "text-black/45"}`}>
              {storage.stale ? "Sem atualizar desde " : "Atualizado em "}{formatDateTime(storage.generatedAt)}
            </span>
          )}
        </div>
        {!storage ? (
          <p className="mt-3 text-sm text-black/55">Monitor ainda não configurado (STORAGE_STATUS_URL no .env).</p>
        ) : !storage.ok ? (
          <p className="mt-3 text-sm text-red-600">{storage.error}</p>
        ) : (
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            {storage.volumes.map((v) => (
              <Bar key={v.mount} label={v.name} used={v.used} total={v.total} detail={`${gb(v.used)} usados · ${gb(v.free)} livres de ${gb(v.total)}`} />
            ))}
            {storage.memTotal && storage.memFree !== undefined && (
              <Bar label="Memória" used={storage.memTotal - storage.memFree} total={storage.memTotal}
                detail={`${mb(storage.memTotal - storage.memFree)} de ${mb(storage.memTotal)}`} />
            )}
            {storage.load !== undefined && storage.cpus && (
              <Bar label="Processador (média de 5 min)" used={storage.load} total={storage.cpus} detail={`${storage.load.toFixed(2)} de ${storage.cpus} núcleo(s)`} />
            )}
          </div>
        )}
      </section>
    </div>
  );
}
