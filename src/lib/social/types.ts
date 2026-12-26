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
  name?: string; // nome da conta na rede (Instagram: "@usuario")
  accessToken: string;
  refreshToken: string | null;
  expiresAt: Date | null;
  serviceUrl?: string | null; // Bluesky: servidor (PDS) da conta
  destinationId?: string | null; // Pinterest: pasta (board) onde os pins são criados
};

// Resultado de uma publicação: mensagem para o painel e, quando a rede informa, o link do post.
// externalId: id do post na rede, usado pelos Insights para buscar as métricas.
export type PublishResult = { message: string; url?: string; externalId?: string };

// Opções do TikTok escolhidas pelo usuário na tela de publicação (exigidas pelas diretrizes do TikTok).
export type TikTokOptions = {
  allowComment?: boolean;
  allowDuet?: boolean;
  allowStitch?: boolean;
  brandOrganic?: boolean; // "Sua marca" (conteúdo promocional)
  brandedContent?: boolean; // "Conteúdo de marca" (parceria paga)
};

// Formato no Facebook e no Instagram: post comum (feed), Reels ou Story.
export type MetaFormat = "FEED" | "REELS" | "STORY";

export type PublishOptions = { tiktokPrivacy?: string; tiktok?: TikTokOptions; format?: MetaFormat };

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
  serviceUrl?: string;
  destinationId?: string;
  destinationName?: string;
};
