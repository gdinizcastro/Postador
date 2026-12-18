// Constantes do mural de ideias que a tela (cliente) também usa; sem acesso ao banco.
export const IDEA_COLORS = ["yellow", "pink", "blue", "green"] as const;
export type IdeaColor = (typeof IDEA_COLORS)[number];
export const IDEA_MAX_CHARS = 500;
export const IDEAS_PER_COMPANY = 200;
