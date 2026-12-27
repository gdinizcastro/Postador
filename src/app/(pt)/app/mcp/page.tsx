import { YOUTUBE_AI_NOTE } from "@/lib/legal";
import Link from "next/link";
import { Flash } from "@/components/Flash";
import { TokenCreator } from "@/components/mcp/TokenCreator";
import { apiVisibleTo } from "@/lib/api/config";
import { AUTOMATION_SUSPENDED_MESSAGE, mcpAllowed, MCP_UPGRADE_MESSAGE } from "@/lib/mcp/access";
import { MCP_RESOURCE } from "@/lib/mcp/config";
import { listAuthorizedClients, listMcpTokens } from "@/lib/mcp/tokens";
import { requireWorkspace } from "@/lib/session";
import { can, permissionMessage } from "@/lib/team-shared";
import { deleteTokenAction, revokeClientAction } from "./actions";

export const metadata = { title: "IA e API" };

const fmt = (d: Date) => d.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-black/10 p-4 md:p-6">
      <h2 className="font-bold">{title}</h2>
      <div className="mt-3 space-y-3 text-sm text-black/75">{children}</div>
    </section>
  );
}

export default async function McpPage({ searchParams }: PageProps<"/app/mcp">) {
  const { user, workspace, role } = await requireWorkspace();
  const q = await searchParams;
  // Na equipe de uma agência, só dono e administrador usam o MCP (ele mexe em todas as empresas).
  const roleOk = can(role, "companies");
  const allowed = roleOk && mcpAllowed(workspace, user.email);
  const [tokens, clients] = await Promise.all([listMcpTokens(user.id), listAuthorizedClients(user.id)]);

  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-semibold">IA e API</h1>
      <p className="mt-2 text-black/60">
        Publique sem abrir o painel: converse com o seu assistente de IA ou ligue o seu próprio sistema.
      </p>
      <Flash ok={q.ok} erro={q.erro} />

      {!roleOk && <div className="mt-6 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900">{permissionMessage("companies")}</div>}
      {roleOk && !allowed && (
        <div className="mt-6 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900">
          {MCP_UPGRADE_MESSAGE} <Link href="/app/plano" className="font-semibold underline">Ver planos</Link>
        </div>
      )}

      {roleOk && workspace.automationSuspendedAt && <div className="mt-6 rounded-2xl bg-red-50 p-4 text-sm text-red-800">{AUTOMATION_SUSPENDED_MESSAGE}</div>}
      {roleOk && apiVisibleTo(user.email) && (
        <Link href="/app/api" className="mt-6 flex items-center justify-between gap-3 rounded-2xl border border-black/10 bg-white p-4 text-sm hover:border-brand">
          <span><strong>API do Postador</strong><span className="block text-black/55">Para ligar sua loja, site ou sistema e publicar automaticamente.</span></span>
          <span className="font-semibold text-brand">Abrir</span>
        </Link>
      )}

      {/* Volta aberto depois de apagar um token ou desconectar um aplicativo (?ok= / ?erro=). */}
      <details open={!!(q.ok || q.erro)} className="group mt-3 rounded-2xl border border-black/10 bg-white">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-2xl p-4 text-sm hover:text-brand [&::-webkit-details-marker]:hidden">
          <span><strong>Assistentes de IA (MCP)</strong><span className="block text-black/55">Para agendar posts conversando com o ChatGPT, o Claude, o Cursor ou o n8n.</span></span>
          <span className="font-semibold text-brand group-open:hidden">Abrir</span>
          <span className="hidden font-semibold text-brand group-open:inline">Fechar</span>
        </summary>
        <div className="space-y-2 px-4 pb-4 text-sm text-black/60 md:px-6">
          <p>Exemplo: &ldquo;agende esta foto no Instagram e no Facebook da Padaria amanhã às 18h&rdquo;.</p>
          <p>{YOUTUBE_AI_NOTE}</p>
        </div>
        <Section title="Endereço do servidor MCP">
          <code className="block break-all rounded-lg bg-black/5 px-3 py-2 font-mono">{MCP_RESOURCE}</code>
          <p><strong>Claude</strong> (site ou app): Configurações → Conectores → Adicionar conector personalizado → cole o endereço → Conectar. Entre com sua conta do Postador e clique em Permitir.</p>
          <p><strong>ChatGPT</strong>: Configurações → Aplicativos e conectores → Criar (modo desenvolvedor) → cole o endereço, autenticação OAuth → Conectar.</p>
          <p><strong>Codex</strong> (app ou terminal): adicione o servidor com <code className="font-mono">codex mcp add postador --url {MCP_RESOURCE}</code> e entre com <code className="font-mono">codex mcp login postador</code>. Depois de clicar em Permitir, o navegador volta para <code className="font-mono">127.0.0.1</code>, que é o próprio Codex no seu computador: ele precisa estar aberto e no mesmo computador do navegador. Se aparecer &quot;conexão recusada&quot;, rode <code className="font-mono">codex mcp login postador --no-browser</code>, abra o link e cole no terminal o endereço completo da página de erro. Mais simples ainda: use um token pessoal (abaixo) com <code className="font-mono">bearer_token_env_var</code> no <code className="font-mono">config.toml</code>.</p>
          <p><strong>Cursor, n8n e outros</strong>: se pedirem OAuth, use o mesmo endereço. Se pedirem um cabeçalho, use um token pessoal abaixo: <code className="font-mono">Authorization: Bearer pst_…</code></p>
        </Section>

        <Section title="Aplicativos conectados">
          {clients.length === 0 ? <p className="text-black/50">Nenhum aplicativo conectado ainda.</p> : (
            <ul className="divide-y divide-black/5">
              {clients.map((c) => (
                <li key={c.clientId} className="flex items-center justify-between gap-3 py-2.5">
                  <span><strong>{c.name}</strong> <span className="text-black/50">desde {fmt(c.since)}</span></span>
                  <form action={revokeClientAction}>
                    <input type="hidden" name="clientId" value={c.clientId} />
                    <button className="text-sm text-red-600 hover:underline">Desconectar</button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title="Tokens pessoais">
          <p>Para ferramentas que não fazem login (n8n, scripts). Quem tiver o token age como você: guarde em lugar seguro e apague se vazar.</p>
          {allowed && <TokenCreator />}
          {tokens.length > 0 && (
            <ul className="divide-y divide-black/5">
              {tokens.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-3 py-2.5">
                  <span>
                    <strong>{t.name}</strong> <span className="font-mono text-black/50">pst_…{t.lastChars}</span>
                    <span className="block text-xs text-black/50">Criado em {fmt(t.createdAt)} · {t.lastUsedAt ? `último uso ${fmt(t.lastUsedAt)}` : "nunca usado"}</span>
                  </span>
                  <form action={deleteTokenAction}>
                    <input type="hidden" name="id" value={t.id} />
                    <button className="text-sm text-red-600 hover:underline">Apagar</button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title="O que a IA consegue fazer">
          <ul className="list-disc space-y-1 pl-5">
            <li>Ver empresas, contas conectadas, plano e limites</li>
            <li>Enviar foto ou vídeo (link público ou arquivo)</li>
            <li>Agendar ou publicar agora, com legenda diferente por rede, Reels e Stories</li>
            <li>Listar, editar, reagendar, cancelar e tentar de novo as publicações</li>
            <li>Salvar rascunhos no mural de ideias</li>
            <li>Ver as estatísticas e pedir análises de concorrentes</li>
          </ul>
          <p className="text-black/50">Valem os mesmos limites do seu plano. Tudo que a IA agenda aparece no painel e no calendário. Criar imagens e vídeos com IA é só pelo painel, em <Link href="/app/ia" className="underline">Estúdio de IA</Link>.</p>
        </Section>
      </details>
    </div>
  );
}
