// Pinterest (API v5). Gratuita; exige conta Business no Pinterest.
// Acesso Trial: os pins só podem ser criados no Sandbox (api-sandbox.pinterest.com) e ficam
// visíveis só para quem criou; o Sandbox não aceita vídeo. Com o acesso Standard aprovado,
// desligar PINTEREST_SANDBOX no .env e os pins passam a ser públicos.
// Cada conta conectada publica numa pasta (board), escolhida na tela Contas.
import fs from "node:fs";
import { BASE_URL, env } from "../env";
import { form, jfetch, sleep } from "./http";
import type { ConnectedAccount, DiscoveredAccount, MediaFile, PublishResult } from "./types";

export const PINTEREST_SCOPES = ["user_accounts:read", "boards:read", "boards:write", "pins:read", "pins:write"];
export const PINTEREST_TITLE_MAX = 100;
export const PINTEREST_DESCRIPTION_MAX = 800;
export const DEFAULT_BOARD_NAME = "Postador";

export const pinterestSandbox = () => env.PINTEREST_SANDBOX !== "false";
export const pinterestApi = () => (pinterestSandbox() ? "https://api-sandbox.pinterest.com/v5" : "https://api.pinterest.com/v5");
const redirectUri = () => `${BASE_URL}/api/connect/pinterest/callback`;
export const pinterestConfigured = () => Boolean(env.PINTEREST_APP_ID && env.PINTEREST_APP_SECRET);

export function pinterestAuthUrl(state: string) {
  return `https://www.pinterest.com/oauth/?${form({
    client_id: env.PINTEREST_APP_ID!, redirect_uri: redirectUri(), response_type: "code",
    scope: PINTEREST_SCOPES.join(","), state })}`;
}

const basic = () => `Basic ${Buffer.from(`${env.PINTEREST_APP_ID}:${env.PINTEREST_APP_SECRET}`).toString("base64")}`;

type TokenResponse = { access_token: string; refresh_token?: string; expires_in?: number };
const tokens = (t: TokenResponse) => ({
  accessToken: t.access_token,
  refreshToken: t.refresh_token,
  // Token de acesso vale 30 dias; o refresh token, 60 dias e é trocado a cada renovação.
  expiresAt: new Date(Date.now() + (t.expires_in ?? 30 * 24 * 3600) * 1000),
});

async function tokenRequest(body: Record<string, string>): Promise<TokenResponse> {
  return jfetch(`${pinterestApi()}/oauth/token`, {
    method: "POST",
    headers: { Authorization: basic(), "Content-Type": "application/x-www-form-urlencoded" },
    body: form(body),
  });
}

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

export type PinterestBoard = { id: string; name: string; privacy?: string };

// Todas as pastas da conta (a API pagina com "bookmark").
export async function listPinterestBoards(accessToken: string): Promise<PinterestBoard[]> {
  const boards: PinterestBoard[] = [];
  let bookmark: string | undefined;
  for (let page = 0; page < 20; page++) {
    const r = await jfetch(`${pinterestApi()}/boards?${form({ page_size: "100", ...(bookmark ? { bookmark } : {}) })}`, { headers: auth(accessToken) });
    for (const b of r.items ?? []) boards.push({ id: String(b.id), name: b.name, privacy: b.privacy });
    bookmark = r.bookmark || undefined;
    if (!bookmark) break;
  }
  return boards;
}

async function createBoard(accessToken: string, name: string): Promise<PinterestBoard> {
  const b = await jfetch(`${pinterestApi()}/boards`, {
    method: "POST", headers: { ...auth(accessToken), "Content-Type": "application/json" },
    body: JSON.stringify({ name, privacy: "PUBLIC" }),
  });
  return { id: String(b.id), name: b.name ?? name, privacy: b.privacy };
}

export async function pinterestCallback(code: string): Promise<DiscoveredAccount[]> {
  const t = tokens(await tokenRequest({ grant_type: "authorization_code", code, redirect_uri: redirectUri() }));
  const me = await jfetch(`${pinterestApi()}/user_account`, { headers: auth(t.accessToken) });
  if (me.account_type && me.account_type !== "BUSINESS")
    throw new Error("A conta do Pinterest precisa ser Business (no Pinterest: Configurações › Configurações da conta › Converter para conta comercial).");
  // Pasta padrão: a primeira pública; sem nenhuma, cria a pasta "Postador". Dá para trocar em Contas.
  const boards = await listPinterestBoards(t.accessToken);
  const board = boards.find((b) => b.privacy !== "SECRET") ?? (await createBoard(t.accessToken, DEFAULT_BOARD_NAME));
  const username = String(me.username ?? "");
  const id = String(me.id ?? username);
  return [{
    platform: "PINTEREST", externalId: id, providerUserId: id,
    name: me.business_name || (username ? `@${username}` : "Pinterest"),
    subtitle: username ? `@${username}` : undefined,
    destinationId: board.id, destinationName: board.name,
    ...t,
  }];
}

export async function pinterestRefresh(refreshToken: string) {
  const t = await tokenRequest({ grant_type: "refresh_token", refresh_token: refreshToken })
    .catch((e: Error) => { throw new Error(`Falha ao renovar o acesso ao Pinterest. Reconecte a conta (${e.message}).`); });
  // O Pinterest devolve um refresh token novo a cada renovação (o antigo deixa de valer).
  const r = tokens(t);
  return { ...r, refreshToken: r.refreshToken || refreshToken };
}

// Título: primeira linha da legenda (até 100 caracteres); descrição: a legenda inteira (até 800).
export function pinterestTitleAndDescription(caption: string) {
  const clean = caption.trim();
  const cut = (s: string, max: number) => {
    const chars = [...s];
    return chars.length <= max ? s : `${chars.slice(0, max - 1).join("").trimEnd()}…`;
  };
  const first = clean.split("\n").find((l) => l.trim())?.trim() || "";
  return { title: cut(first, PINTEREST_TITLE_MAX), description: cut(clean, PINTEREST_DESCRIPTION_MAX) };
}

// Primeiro link da legenda vira o destino do pin (clicável no Pinterest).
export const firstLink = (text: string) => text.match(/https?:\/\/[^\s<>"']+[^\s<>"'.,;:!?)]/)?.[0];

const HINTS: [RegExp, string][] = [
  [/^29:|trial access/i, "O app do Pinterest ainda está no acesso Trial: só dá para publicar no Sandbox (PINTEREST_SANDBOX=true no .env) até a aprovação do acesso Standard."],
  [/board.*not found|board_id/i, "A pasta escolhida no Pinterest não existe mais. Escolha outra pasta na tela Contas."],
  [/unable to reach the url|could not fetch|image.*download/i, "O Pinterest não conseguiu baixar a imagem. Tente de novo em alguns minutos."],
];

async function uploadVideo(acc: ConnectedAccount, media: MediaFile): Promise<string> {
  const reg = await jfetch(`${pinterestApi()}/media`, {
    method: "POST", headers: { ...auth(acc.accessToken), "Content-Type": "application/json" },
    body: JSON.stringify({ media_type: "video" }),
  });
  // Envio direto para o armazenamento do Pinterest (S3): todos os parâmetros + o arquivo em "file".
  const fd = new FormData();
  for (const [k, v] of Object.entries(reg.upload_parameters ?? {})) fd.append(k, String(v));
  fd.append("file", new Blob([await fs.promises.readFile(media.path)], { type: media.mime }), media.name);
  const up = await fetch(reg.upload_url, { method: "POST", body: fd });
  if (!up.ok) throw new Error(`Falha ao enviar o vídeo ao Pinterest (HTTP ${up.status}).`);
  for (let i = 0; i < 60; i++) {
    const s = await jfetch(`${pinterestApi()}/media/${reg.media_id}`, { headers: auth(acc.accessToken) });
    if (s.status === "succeeded") return String(reg.media_id);
    if (s.status === "failed") throw new Error("O Pinterest não conseguiu processar o vídeo.");
    await sleep(5000);
  }
  throw new Error("O Pinterest demorou demais para processar o vídeo.");
}

export async function publishPinterest(acc: ConnectedAccount, media: MediaFile, caption: string): Promise<PublishResult> {
  if (!acc.destinationId) throw new Error("Escolha a pasta do Pinterest na tela Contas.");
  if (media.kind === "video" && pinterestSandbox())
    throw new Error("O Sandbox do Pinterest (acesso Trial) não aceita vídeo. Vídeos ficam disponíveis depois da aprovação do acesso Standard.");
  const { title, description } = pinterestTitleAndDescription(caption);
  try {
    const media_source = media.kind === "video"
      ? { source_type: "video_id", media_id: await uploadVideo(acc, media), cover_image_key_frame_time: 1 }
      : { source_type: "image_url", url: media.url };
    const link = firstLink(caption);
    const pin = await jfetch(`${pinterestApi()}/pins`, {
      method: "POST", headers: { ...auth(acc.accessToken), "Content-Type": "application/json" },
      body: JSON.stringify({ board_id: acc.destinationId, title, description, ...(link ? { link } : {}), media_source }),
    });
    return {
      message: `Pin criado no Pinterest (id ${pin.id})${pinterestSandbox() ? " no Sandbox, visível só para você" : ""}`,
      url: pinterestSandbox() ? undefined : `https://www.pinterest.com/pin/${pin.id}/`,
      externalId: String(pin.id),
    };
  } catch (e) {
    const msg = (e as Error).message;
    const hint = HINTS.find(([re]) => re.test(msg));
    throw hint ? new Error(hint[1]) : e;
  }
}
