import type { Role } from "@/generated/prisma/enums";
import { limitsOf, type PlanState } from "./plans";

// Papel que vale de verdade: sem equipe no plano (ex.: o Agência acabou), quem não é dono só vê.
export function effectiveRole(role: Role, ws: PlanState): Role {
  return role !== "OWNER" && limitsOf(ws).maxTeamMembers <= 1 ? "VIEWER" : role;
}
