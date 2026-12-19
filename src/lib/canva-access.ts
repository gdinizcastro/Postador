import { canvaConfigured } from "./canva";
import { limitsOf, type PlanState } from "./plans";

// Por que o "Editar no Canva" não está liberado para esta conta (null = liberado).
export function canvaBlockReason(workspace: PlanState): string | null {
  if (!canvaConfigured()) return "A integração com o Canva ainda não foi configurada no servidor.";
  if (!limitsOf(workspace).canva) return "Editar no Canva faz parte dos planos Pro + IA e Agência.";
  return null;
}
