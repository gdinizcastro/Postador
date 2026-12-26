// Provedores de login OAuth das redes. Um provedor pode trazer mais de uma rede
// (a Meta devolve Páginas do Facebook e contas do Instagram vinculadas).
import { env } from "../env";
import { metaAuthUrl, metaCallback } from "./meta";
import { tiktokAuthUrl, tiktokCallback } from "./tiktok";
import { newPkceVerifier, xAuthUrl, xCallback } from "./x";
import { threadsAuthUrl, threadsCallback } from "./threads";
import { youtubeAuthUrl, youtubeCallback, youtubeConfigured } from "./youtube";
import { pinterestAuthUrl, pinterestCallback, pinterestConfigured, pinterestSandbox } from "./pinterest";
import type { DiscoveredAccount } from "./types";
import { isAdminEmail } from "../admin-emails";
import { X_ENABLED } from "../features";
import type { Platform } from "@/generated/prisma/enums";

// Redes com login OAuth. O Bluesky conecta com senha de app (formulário em /app/contas).
export type ProviderSlug = "meta" | "threads" | "tiktok" | "youtube" | "pinterest" | "x";

export type Provider = {
  slug: ProviderSlug;
  label: string;
  platforms: Platform[];
  configured: () => boolean;
  // Ainda sem aprovação da rede: só administradores conectam (para testar e gravar a demonstração).
  pendingApproval?: () => boolean;
  // Devolve a URL de autorização; `verifier` só existe para PKCE (X).
  // comments: pede também as permissões de comentários (só para quem tem a função ligada).
  start: (state: string, opts?: { verifier?: string; comments?: boolean }) => string;
  needsVerifier?: boolean;
  finish: (code: string, verifier?: string) => Promise<DiscoveredAccount[]>;
};

export const PROVIDERS: Record<ProviderSlug, Provider> = {
  meta: {
    slug: "meta", label: "Facebook e Instagram", platforms: ["FACEBOOK", "INSTAGRAM"],
    configured: () => Boolean(env.META_APP_ID && env.META_APP_SECRET),
    start: (state, o) => metaAuthUrl(state, o?.comments),
    finish: (code) => metaCallback(code),
  },
  threads: {
    slug: "threads", label: "Threads", platforms: ["THREADS"],
    configured: () => Boolean(env.THREADS_APP_ID && env.THREADS_APP_SECRET),
    start: (state, o) => threadsAuthUrl(state, o?.comments),
    finish: (code) => threadsCallback(code),
  },
  tiktok: {
    slug: "tiktok", label: "TikTok", platforms: ["TIKTOK"],
    configured: () => Boolean(env.TIKTOK_CLIENT_KEY && env.TIKTOK_CLIENT_SECRET),
    start: (state) => tiktokAuthUrl(state),
    finish: (code) => tiktokCallback(code),
  },
  youtube: {
    slug: "youtube", label: "YouTube", platforms: ["YOUTUBE"],
    configured: youtubeConfigured,
    start: (state, o) => youtubeAuthUrl(state, o?.comments),
    finish: (code) => youtubeCallback(code),
  },
  pinterest: {
    slug: "pinterest", label: "Pinterest", platforms: ["PINTEREST"],
    configured: pinterestConfigured,
    // No acesso Trial os pins só aparecem para quem criou: não serve para clientes.
    pendingApproval: pinterestSandbox,
    start: (state) => pinterestAuthUrl(state),
    finish: (code) => pinterestCallback(code),
  },
  x: {
    slug: "x", label: "X (Twitter)", platforms: ["X"], needsVerifier: true,
    configured: () => Boolean(env.X_CLIENT_ID),
    start: (state, o) => xAuthUrl(state, o!.verifier!),
    finish: (code, verifier) => xCallback(code, verifier!),
  },
};

const isEnabled = (p: Provider) => p.slug !== "x" || X_ENABLED;

// Provedores que aparecem no site (o X fica escondido enquanto X_ENABLED não for "true").
export const enabledProviders = (): Provider[] => Object.values(PROVIDERS).filter(isEnabled);

export const getProvider = (slug: string): Provider | null =>
  Object.hasOwn(PROVIDERS, slug) && isEnabled(PROVIDERS[slug as ProviderSlug]) ? PROVIDERS[slug as ProviderSlug] : null;

// Rede esperando aprovação fica bloqueada para clientes.
export const canConnect = (p: Provider, email: string | null | undefined) => !p.pendingApproval?.() || isAdminEmail(email);

export { newPkceVerifier };
