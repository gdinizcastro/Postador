// Quem pode usar o servidor MCP: o plano do workspace precisa incluir o MCP (Pro + IA e Agência).
// Administradores (ADMIN_EMAILS) também podem, com plano ativo, para testar antes de vender.
import { db } from "../db";
import { isAdminEmail } from "../admin-emails";
import { PLAN_SELECT, isActivePlan, limitsOf, type PlanState } from "../plans";
import { can } from "../team-shared";
import { effectiveRole } from "../session-role";

export const MCP_UPGRADE_MESSAGE =
  "O servidor MCP faz parte dos planos Pro + IA e Agência. Veja os planos em https://postador.site/app/plano.";

export const AUTOMATION_SUSPENDED_MESSAGE =
  "O acesso por API e por assistentes de IA foi suspenso nesta conta. Fale com o suporte: https://postador.site/suporte.";

export function mcpAllowed(ws: PlanState, email: string | null | undefined) {
  if (limitsOf(ws).mcp) return true;
  return isActivePlan(ws.plan) && isAdminEmail(email);
}

// suspended: o administrador suspendeu a API e o MCP desta conta (allowed também fica falso).
export type McpContext = { userId: string; workspaceId: string; allowed: boolean; suspended?: boolean; perMinute?: number };

// Workspace do usuário e se o plano dá direito ao MCP. Sem workspaceId (OAuth), usa a conta própria da
// pessoa (onde é dona), ou a primeira. Na equipe de uma agência, só dono e administrador usam o MCP.
export async function mcpContextFor(userId: string, workspaceId?: string): Promise<McpContext | null> {
  const m = await db.membership.findFirst({
    where: { userId, ...(workspaceId ? { workspaceId } : {}) },
    include: { workspace: { select: { id: true, automationSuspendedAt: true, ...PLAN_SELECT } }, user: { select: { email: true, banned: true } } },
    orderBy: [{ role: "asc" }, { createdAt: "asc" }],
  });
  if (!m || m.user.banned) return null;
  const roleOk = can(effectiveRole(m.role, m.workspace), "companies");
  const suspended = !!m.workspace.automationSuspendedAt;
  return {
    userId, workspaceId: m.workspace.id, suspended, allowed: !suspended && roleOk && mcpAllowed(m.workspace, m.user.email),
    perMinute: limitsOf(m.workspace).automationRequestsPerMinute,
  };
}
