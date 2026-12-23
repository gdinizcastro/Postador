// Utilitários dos testes de publicação: fetch falso para as APIs das redes e dados de exemplo.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { encrypt } from "@/lib/crypto";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import type { Plan, Platform } from "@/generated/prisma/enums";

// ---------- fetch falso ----------

type Handler = (url: string, init?: RequestInit) => unknown; // objeto = JSON 200; Response = como está
export type FetchCall = { url: string; method: string };

const realFetch = globalThis.fetch;

// Troca o fetch global: cada URL é respondida pela primeira rota que casar. Nada sai para a internet.
export function mockFetch(routes: [RegExp, Handler][]) {
  const calls: FetchCall[] = [];
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    calls.push({ url, method: init?.method ?? "GET" });
    const route = routes.find(([re]) => re.test(url));
    if (!route) return new Response(JSON.stringify({ error: { message: `rota não mockada: ${url}` } }), { status: 500 });
    const out = await route[1](url, init);
    return out instanceof Response ? out : new Response(JSON.stringify(out), { status: 200 });
  }) as typeof fetch;
  return calls;
}

export const restoreFetch = () => { globalThis.fetch = realFetch; };

export const apiError = (message: string, status = 400) =>
  new Response(JSON.stringify({ error: { message } }), { status });

// Respostas de sucesso de cada rede, para foto (contas com externalId "<rede>-1").
export const happyRoutes = (): [RegExp, Handler][] => [
  [/graph\.facebook\.com\/v[\d.]+\/facebook-1\/photos/, () => ({ id: "ph1", post_id: "facebook-1_99" })],
  [/graph\.facebook\.com\/v[\d.]+\/instagram-1\/media_publish/, () => ({ id: "igmedia1" })],
  [/graph\.facebook\.com\/v[\d.]+\/instagram-1\/media$/, () => ({ id: "container1" })],
  [/graph\.facebook\.com\/v[\d.]+\/container1\?/, () => ({ status_code: "FINISHED" })],
  [/graph\.facebook\.com\/v[\d.]+\/igmedia1\?/, () => ({ permalink: "https://www.instagram.com/p/ABC/" })],
  [/open\.tiktokapis\.com\/v2\/post\/publish\/content\/init/, () => ({ data: { publish_id: "pub1" }, error: { code: "ok" } })],
  [/open\.tiktokapis\.com\/v2\/post\/publish\/status\/fetch/, () => ({ data: { status: "PUBLISH_COMPLETE" }, error: { code: "ok" } })],
  [/api\.x\.com\/2\/media\/upload$/, () => ({ data: { id: "xm1" } })],
  [/api\.x\.com\/2\/tweets/, () => ({ data: { id: "tw1" } })],
];

// ---------- dados ----------

export const TEST_EMAIL_DOMAIN = "@posts.teste.local";

export async function seedWorkspace(opts: { plan?: Plan; trialEndsAt?: Date | null; platforms?: Platform[]; xCredits?: number } = {}) {
  const id = crypto.randomUUID();
  const user = await db.user.create({ data: { id, name: "Teste", email: `${id}${TEST_EMAIL_DOMAIN}` } });
  const workspace = await db.workspace.create({
    data: {
      name: "WS", plan: opts.plan ?? "PRO", xCredits: opts.xCredits ?? 1000,
      // Em teste grátis sem data informada: 14 dias a partir de agora.
      trialEndsAt: opts.trialEndsAt !== undefined ? opts.trialEndsAt : opts.plan === "TRIAL" ? new Date(Date.now() + 14 * 86_400_000) : null,
      memberships: { create: { userId: user.id, role: "OWNER" } },
    },
  });
  const company = await db.company.create({ data: { name: "Loja", workspaceId: workspace.id } });
  const accounts = {} as Record<Platform, Awaited<ReturnType<typeof db.socialAccount.create>>>;
  for (const p of opts.platforms ?? (["FACEBOOK", "INSTAGRAM", "TIKTOK", "X"] as Platform[])) {
    accounts[p] = await db.socialAccount.create({
      data: { companyId: company.id, platform: p, externalId: `${p.toLowerCase()}-1`, name: `${p} conta`,
        accessTokenEnc: encrypt(`token-${p}`) },
    });
  }
  return { user, workspace, company, accounts };
}

export async function seedMedia(workspaceId: string, kind: "IMAGE" | "VIDEO" = "IMAGE") {
  fs.mkdirSync(env.UPLOAD_DIR, { recursive: true });
  const fileName = `t${crypto.randomBytes(8).toString("hex")}${kind === "IMAGE" ? ".jpg" : ".mp4"}`;
  fs.writeFileSync(path.resolve(env.UPLOAD_DIR, fileName), Buffer.alloc(1024, 1));
  return db.media.create({
    data: { workspaceId, fileName, mime: kind === "IMAGE" ? "image/jpeg" : "video/mp4", kind, size: 1024 },
  });
}

export const fileExists = (fileName: string) => fs.existsSync(path.resolve(env.UPLOAD_DIR, fileName));

export async function cleanup() {
  await db.post.deleteMany({ where: { company: { workspace: { memberships: { some: { user: { email: { endsWith: TEST_EMAIL_DOMAIN } } } } } } } });
  await db.workspace.deleteMany({ where: { memberships: { some: { user: { email: { endsWith: TEST_EMAIL_DOMAIN } } } } } });
  await db.user.deleteMany({ where: { email: { endsWith: TEST_EMAIL_DOMAIN } } });
}
