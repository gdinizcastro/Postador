// Papéis da equipe e o que cada um pode fazer (usado no servidor e nas telas).
// Decisão do Gustavo (18/12/2026): Administrador faz tudo menos pagar e cancelar o plano; Editor cria,
// agenda e usa a IA, mas não mexe em empresas, contas de redes nem equipe; Leitor só vê.
import type { Role } from "@/generated/prisma/enums";

export type Permission =
  | "billing" // assinar, pagar, cancelar, trocar cartão, ativar testes
  | "team" // convidar, mudar papel e empresas de quem é da equipe, remover
  | "companies" // criar/renomear/excluir empresas, conectar/desconectar contas de redes, MCP
  | "publish"; // criar, agendar, editar e cancelar posts; IA; mural de ideias

const RULES: Record<Role, Permission[]> = {
  OWNER: ["billing", "team", "companies", "publish"],
  ADMIN: ["team", "companies", "publish"],
  EDITOR: ["publish"],
  VIEWER: [],
};

export const can = (role: Role, perm: Permission) => RULES[role].includes(perm);

export const ROLE_LABEL: Record<Role, string> = {
  OWNER: "Dono",
  ADMIN: "Administrador",
  EDITOR: "Editor",
  VIEWER: "Leitor",
};

export const ROLE_HELP: Record<Exclude<Role, "OWNER">, string> = {
  ADMIN: "Faz tudo, menos pagar e cancelar o plano. Vê todas as empresas.",
  EDITOR: "Cria, agenda e usa a IA. Não mexe em empresas, contas de redes nem equipe.",
  VIEWER: "Só vê as publicações, o calendário e os resultados.",
};

// Papéis que podem ser dados por convite (o dono é sempre quem paga o plano).
export const INVITE_ROLES = ["ADMIN", "EDITOR", "VIEWER"] as const satisfies Role[];
export type InviteRole = (typeof INVITE_ROLES)[number];
export const parseInviteRole = (v: unknown): InviteRole =>
  INVITE_ROLES.includes(v as InviteRole) ? (v as InviteRole) : "EDITOR";

// Dono e administrador sempre veem todas as empresas.
export const seesAllCompanies = (role: Role) => role === "OWNER" || role === "ADMIN";

export const permissionMessage = (perm: Permission) =>
  perm === "billing" ? "Só o dono da conta pode mudar o plano e os pagamentos."
  : perm === "team" ? "Só o dono ou um administrador pode mexer na equipe."
  : perm === "companies" ? "Só o dono ou um administrador pode mexer em empresas e contas de redes."
  : "Seu acesso é só de leitura. Peça a um administrador para mudar seu papel.";
