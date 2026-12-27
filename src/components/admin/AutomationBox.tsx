import { setAutomationSuspendedAction } from "@/app/(pt)/admin/actions";
import { formatDateTime } from "@/lib/format";

// API e assistentes de IA de uma conta, na tela do usuário: uso do mês e botão de suspender (ex.: spam).
export function AutomationBox({ userId, ws }: {
  userId: string;
  ws: { id: string; automationSuspendedAt: Date | null; _count: { apiKeys: number; mcpTokens: number; apiPosts: number } };
}) {
  const off = ws.automationSuspendedAt;
  return (
    <div className="mt-5 border-t border-black/5 pt-4">
      <h3 className="font-semibold">API e assistentes de IA{off && <span className="text-red-700"> · suspensos desde {formatDateTime(off)}</span>}</h3>
      <p className="mt-1 text-sm text-black/60">
        {ws._count.apiPosts} post(s) pela API neste mês · {ws._count.apiKeys} chave(s) de API · {ws._count.mcpTokens} token(s) de IA
      </p>
      <form action={setAutomationSuspendedAction} className="mt-3">
        <input type="hidden" name="userId" value={userId} />
        <input type="hidden" name="workspaceId" value={ws.id} />
        <input type="hidden" name="suspend" value={off ? "0" : "1"} />
        <button className={`rounded-xl px-4 py-2 text-sm font-semibold ${off ? "bg-emerald-600 text-white" : "border border-red-300 text-red-700 hover:bg-red-50"}`}>
          {off ? "Liberar API e IA" : "Suspender API e IA"}
        </button>
        {!off && <p className="mt-2 text-xs text-black/50">Bloqueia a API, o ChatGPT, o Claude e o n8n nesta conta. O painel dela continua funcionando e os posts já agendados saem normalmente.</p>}
      </form>
    </div>
  );
}
