import type { Platform } from "@/generated/prisma/enums";

export type MediaFile = {
  path: string; // caminho no disco
  name: string;
  mime: string;
  kind: "image" | "video";
  url: string; // URL pública HTTPS (Instagram e foto do TikTok baixam daqui)
};

// Conta já com tokens descriptografados.
export type ConnectedAccount = {
  id: string;
  platform: Platform;
  externalId: string;
  accessToken: string;
  refreshToken: string | null;
  expiresAt: Date | null;
};

// Resultado de uma publicação: mensagem para o painel e, quando a rede informa, o link do post.
export type PublishResult = { message: string; url?: string };

export type PublishOptions = { tiktokPrivacy?: string };

// Contas descobertas no callback OAuth, antes de salvar.
export type DiscoveredAccount = {
  platform: Platform;
  externalId: string;
  providerUserId?: string; // quem autorizou (id do usuário na rede)
  name: string;
  subtitle?: string;
  accessToken: string;
  refreshToken?: string;
  expiresAt?: Date;
};
