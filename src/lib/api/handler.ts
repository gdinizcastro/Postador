// Entrada de todas as rotas da API: confere a chave, o plano, a suspensão e o limite por minuto,
// e transforma os erros esperados em { error: { code, message } }.
import { z } from "zod";
import { NotFoundError } from "../companies";
import { db } from "../db";
import { LimitError } from "../limits";
import { AUTOMATION_SUSPENDED_MESSAGE } from "../mcp/access";
import { PLAN_SELECT } from "../plans";
import { PostError } from "../posts";
import { withinLimit } from "../rate-limit";
import { effectiveRole } from "../session-role";
import { can } from "../team-shared";
import { apiLimitsFor, apiOn, type ApiLimits } from "./config";
import { ApiError, invalid } from "./errors";
import { findApiKey } from "./keys";

export type ApiContext = {
  keyId: string;
  workspaceId: string;
  userId: string;
  companyId: string | null; // chave presa a uma empresa
  readOnly: boolean;
  limits: ApiLimits;
};

export async function authenticate(req: Request): Promise<ApiContext> {
  if (!apiOn()) throw new ApiError(404, "not_found", "Endereço não encontrado.");
  const bearer = (req.headers.get("authorization") ?? "").match(/^Bearer\s+(\S+)$/i)?.[1];
  const key = bearer ? await findApiKey(bearer) : null;
  if (!key) throw new ApiError(401, "unauthorized", "Chave de API ausente, inválida ou apagada. Envie Authorization: Bearer pak_…");
  const m = await db.membership.findFirst({
    where: { userId: key.userId, workspaceId: key.workspaceId },
    include: { workspace: { select: { automationSuspendedAt: true, ...PLAN_SELECT } }, user: { select: { email: true, banned: true } } },
  });
  // Quem criou a chave saiu da equipe, perdeu o papel ou foi suspenso: a chave para de valer.
  if (!m || m.user.banned || !can(effectiveRole(m.role, m.workspace), "companies"))
    throw new ApiError(403, "forbidden", "Quem criou esta chave não tem mais permissão nesta conta. Crie outra chave.");
  if (m.workspace.automationSuspendedAt) throw new ApiError(403, "suspended", AUTOMATION_SUSPENDED_MESSAGE);
  const limits = apiLimitsFor(m.workspace, m.user.email);
  if (!limits) throw new ApiError(403, "plan_required", "A API faz parte dos planos Pro + IA e Agência. Veja os planos em https://postador.site/app/plano.");
  if (!(await withinLimit(`api:${key.workspaceId}`, limits.requestsPerMinute, 60)))
    throw new ApiError(429, "rate_limited", `Limite de ${limits.requestsPerMinute} chamadas por minuto. Espere um pouco e tente de novo.`, { "retry-after": "60" });
  if (key.readOnly && req.method !== "GET") throw new ApiError(403, "read_only", "Esta chave é só de leitura.");
  return { keyId: key.id, workspaceId: key.workspaceId, userId: key.userId, companyId: key.companyId, readOnly: key.readOnly, limits };
}

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { "cache-control": "no-store", ...headers } });

function toApiError(e: unknown): ApiError | null {
  if (e instanceof ApiError) return e;
  if (e instanceof NotFoundError) return new ApiError(404, "not_found", e.message);
  if (e instanceof PostError) return new ApiError(422, "post_rejected", e.message);
  if (e instanceof LimitError) return new ApiError(422, "limit_reached", e.message);
  return null;
}

type Params = Record<string, string>;
type Result = { status?: number; body: unknown };

// Cria o handler de uma rota: export const GET = route(async (ctx, req, params) => ({ body }));
export function route<P extends Params = Params>(fn: (ctx: ApiContext, req: Request, params: P) => Promise<Result>) {
  return async (req: Request, extra: { params: Promise<P> }) => {
    try {
      const r = await fn(await authenticate(req), req, await extra.params);
      return json(r.body, r.status);
    } catch (e) {
      const err = toApiError(e);
      if (err) return json({ error: { code: err.code, message: err.message } }, err.status, err.headers);
      console.error("[api] erro", e);
      return json({ error: { code: "internal_error", message: "Erro interno do Postador. Tente de novo em instantes." } }, 500);
    }
  };
}

const MAX_JSON_BYTES = 200_000;
const ptError = z.locales.pt().localeError;

export function check<T extends z.ZodType>(schema: T, data: unknown): z.output<T> {
  const r = schema.safeParse(data, { error: ptError });
  if (r.success) return r.data;
  const i = r.error.issues[0];
  throw invalid(i.path.length ? `Campo "${i.path.join(".")}": ${i.message}` : i.message);
}

// Lê o corpo JSON com teto de tamanho (mesmo sem Content-Length) e devolve o texto e o valor conferido.
export async function readJson<T extends z.ZodType>(req: Request, schema: T) {
  const chunks: Uint8Array[] = [];
  let size = 0;
  if (req.body) for await (const c of req.body as unknown as AsyncIterable<Uint8Array>) {
    size += c.length;
    if (size > MAX_JSON_BYTES) throw new ApiError(413, "too_large", "Pedido grande demais.");
    chunks.push(c);
  }
  const raw = Buffer.concat(chunks).toString("utf8");
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw invalid("O corpo do pedido precisa ser um JSON válido.");
  }
  return { raw, data: check(schema, data) };
}
