import Link from "next/link";
import { notFound } from "next/navigation";
import { Flash } from "@/components/Flash";
import { KeyCreator } from "@/components/api/KeyCreator";
import { apiLimitsFor, apiVisibleTo } from "@/lib/api/config";
import { apiPostsThisMonth, listApiKeys } from "@/lib/api/keys";
import { API_PENDING_REVIEW, API_PLATFORMS } from "@/lib/api/shared";
import { db } from "@/lib/db";
import { BASE_URL } from "@/lib/env";
import { isPlatformActive, networksText } from "@/lib/features";
import { formatDateTime } from "@/lib/format";
import { AUTOMATION_SUSPENDED_MESSAGE } from "@/lib/mcp/access";
import { TIERS } from "@/lib/plans";
import { requireWorkspace } from "@/lib/session";
import { WORDPRESS_PLUGIN } from "@/lib/wordpress";
import { can, permissionMessage } from "@/lib/team-shared";
import { revokeKeyAction } from "./actions";

export const metadata = { title: "API do Postador" };

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl border border-black/10 bg-white p-6 md:p-8">
      <h2 className="text-lg font-bold">{title}</h2>
      <div className="mt-4 space-y-3 text-sm text-black/75">{children}</div>
    </section>
  );
}

const Code = ({ children }: { children: string }) => (
  <pre className="overflow-x-auto rounded-xl bg-night p-4 font-mono text-xs leading-relaxed text-white/90">{children}</pre>
);

const ROUTES = [
  ["GET /me", "Plano, limites e uso do mês"],
  ["GET /companies", "Suas empresas"],
  ["GET /companies/{id}/accounts", "Redes conectadas em uma empresa"],
  ["POST /media", "Enviar foto ou vídeo (link ou arquivo)"],
  ["POST /posts", "Agendar ou publicar agora"],
  ["GET /posts", "Listar publicações"],
  ["GET /posts/{id}", "Ver o andamento em cada rede"],
  ["PATCH /posts/{id}", "Trocar a legenda ou o horário"],
  ["DELETE /posts/{id}", "Cancelar antes de sair"],
  ["POST /posts/{id}/retry", "Tentar de novo as redes com erro"],
];

export default async function ApiPage({ searchParams }: PageProps<"/app/api">) {
  const { user, workspace, role } = await requireWorkspace();
  if (!apiVisibleTo(user.email)) notFound();
  const q = await searchParams;
  const roleOk = can(role, "companies");
  const limits = roleOk ? apiLimitsFor(workspace, user.email) : null;
  const [keys, used, companies] = roleOk ? await Promise.all([
    listApiKeys(workspace.id), apiPostsThisMonth(workspace.id),
    db.company.findMany({ where: { workspaceId: workspace.id }, orderBy: { createdAt: "asc" }, select: { id: true, name: true } }),
  ]) : [[], 0, []];
  const pending = API_PENDING_REVIEW.filter(isPlatformActive);
  const n = (v: number) => v.toLocaleString("pt-BR");

  return (
    <div className="max-w-3xl">
      <Link href="/app/mcp" className="text-sm text-black/55 hover:text-brand">← IA e API</Link>
      <h1 className="mt-2 text-2xl font-semibold">API do Postador</h1>
      <p className="mt-2 text-black/60">Ligue o Postador à sua loja, site, planilha ou sistema e publique nas suas contas automaticamente.</p>
      <Flash ok={q.ok} erro={q.erro} />

      {!roleOk && <div className="mt-6 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900">{permissionMessage("companies")}</div>}
      {roleOk && !limits && (
        <div className="mt-6 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900">
          Sua conta está sem plano, e a API precisa de um. <Link href="/app/plano" className="font-semibold underline">Ver planos</Link>
        </div>
      )}
      {workspace.automationSuspendedAt && <div className="mt-6 rounded-2xl bg-red-50 p-4 text-sm text-red-800">{AUTOMATION_SUSPENDED_MESSAGE}</div>}

      {roleOk && (
        <div className="mt-6 space-y-6">
          {limits && (
            <Section title="Uso deste mês">
              <p><strong className="text-2xl text-ink">{n(used)}</strong> de {n(limits.postsPerMonth)} posts criados pela API</p>
              <div className="h-2 overflow-hidden rounded-full bg-black/5"><div className="h-full rounded-full bg-brand" style={{ width: `${Math.min(100, (used / limits.postsPerMonth) * 100)}%` }} /></div>
              <p className="text-black/50">Um post em várias redes conta uma vez. Até {limits.requestsPerMinute} chamadas por minuto. O que você cria pelo painel não conta aqui.</p>
              {workspace.plan !== "PRO" && <p data-compra="">Precisa de mais? O {TIERS.PRO.label} tem {n(TIERS.PRO.apiPostsPerMonth)} posts por mês pela API. <Link href="/app/plano" className="font-semibold text-brand underline">Ver planos</Link></p>}
            </Section>
          )}

          <Section title="Chaves">
            <p>Quem tiver a chave publica nas suas redes. Guarde em lugar seguro, use uma para cada sistema e apague se vazar.</p>
            {limits && <KeyCreator companies={companies} />}
            {keys.length > 0 && (
              <ul className="divide-y divide-black/5">
                {keys.map((k) => (
                  <li key={k.id} className="flex items-center justify-between gap-3 py-2.5">
                    <span>
                      <strong>{k.name}</strong> <span className="font-mono text-black/50">pak_…{k.lastChars}</span>
                      <span className="block text-xs text-black/50">
                        {k.company ? `Só ${k.company.name}` : "Todas as empresas"}{k.readOnly && " · só leitura"} · {n(k._count.posts)} post(s) no mês · {k.lastUsedAt ? `último uso ${formatDateTime(k.lastUsedAt)}` : "nunca usada"} · criada por {k.user.name || "membro da equipe"}
                      </span>
                    </span>
                    <form action={revokeKeyAction}>
                      <input type="hidden" name="id" value={k.id} />
                      <button aria-label={`Apagar a chave ${k.name}`} className="text-sm text-red-600 hover:underline">Apagar</button>
                    </form>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section title="Seu site é em WordPress?">
            <p>Instale o plugin do Postador, cole uma chave e envie os posts do site para as suas redes, sem programar.</p>
            <p>
              <a href={WORDPRESS_PLUGIN.href} download className="inline-block rounded-xl bg-brand px-4 py-2 font-semibold text-white hover:bg-brand-dark">Baixar o plugin</a>{" "}
              <Link href="/documentacao#wordpress" className="ml-2 font-semibold text-brand">Como instalar</Link>
            </p>
          </Section>

          <Section title="Como usar">
            <p>Endereço: <code className="break-all rounded bg-black/5 px-1.5 py-0.5 font-mono">{BASE_URL}/api/v1</code>. Envie a chave em todas as chamadas.</p>
            <p className="font-semibold text-ink">1. Envie a foto ou o vídeo</p>
            <Code>{`curl ${BASE_URL}/api/v1/media \\
  -H "Authorization: Bearer pak_SUA_CHAVE" \\
  -H "Content-Type: application/json" \\
  -d '{"url": "https://seusite.com.br/foto.jpg"}'`}</Code>
            <p className="font-semibold text-ink">2. Agende o post</p>
            <Code>{`curl ${BASE_URL}/api/v1/posts \\
  -H "Authorization: Bearer pak_SUA_CHAVE" \\
  -H "Content-Type: application/json" \\
  -H "Idempotency-Key: pedido-123" \\
  -d '{
    "company_id": "ID_DA_EMPRESA",
    "media_id": "ID_DO_PASSO_1",
    "account_ids": ["ID_DA_CONTA"],
    "caption": "Promoção de hoje!",
    "scheduled_at": "2027-01-20T18:30"
  }'`}</Code>
            <ul className="list-disc space-y-1 pl-5">
              <li>Sem <code>scheduled_at</code>, o post sai na hora. Sem fuso, vale o horário de Brasília.</li>
              <li>Com <code>Idempotency-Key</code>, repetir o mesmo pedido não publica duas vezes.</li>
              <li>O arquivo também pode ir direto no corpo, com o <code>Content-Type</code> dele (ex.: <code>video/mp4</code>).</li>
            </ul>
          </Section>

          <Section title="O que dá para fazer">
            <ul className="divide-y divide-black/5">
              {ROUTES.map(([r, d]) => <li key={r} className="flex flex-wrap justify-between gap-x-4 gap-y-0.5 py-2"><code className="font-mono text-xs text-ink">{r}</code><span className="text-black/60">{d}</span></li>)}
            </ul>
            <p>Redes: {networksText(API_PLATFORMS)}. X e YouTube ficam de fora da API: publique neles pelo painel. No TikTok, você confirma cada post em <Link href="/app/confirmar" className="font-semibold text-brand">Confirmar posts</Link> antes de ele sair.</p>
            {pending.length > 0 && (
              <p className="rounded-xl bg-amber-50 p-3 text-amber-900">
                {networksText(pending)} ainda precisam aprovar o nosso app. Até a aprovação, pode não ser possível conectar ou publicar nessas redes.
              </p>
            )}
            <p><Link href="/documentacao#api" className="font-semibold text-brand">Ver a documentação completa</Link> · <Link href="/termos" className="font-semibold text-brand">Regras de uso</Link></p>
          </Section>
        </div>
      )}
    </div>
  );
}
