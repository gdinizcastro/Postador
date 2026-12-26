// Servidor MCP do Postador (https://postador.site/mcp), no transporte HTTP do MCP (só POST, sem sessão).
// Duas formas de entrar:
//  - OAuth 2.1 (conectores do ChatGPT, Claude etc.): token JWT emitido por /api/auth, preso a este endereço;
//  - token pessoal "pst_..." criado em /app/mcp (n8n, Cursor, scripts).
import { createMcpHandler } from "@modelcontextprotocol/server";
import { requireMcpAuth } from "@better-auth/mcp";
import { auth } from "@/lib/auth";
import { mcpContextFor, type McpContext } from "@/lib/mcp/access";
import { MCP_RESOURCE, PERSONAL_TOKEN_PREFIX } from "@/lib/mcp/config";
import { buildMcpServer } from "@/lib/mcp/server";
import { resolveMcpToken } from "@/lib/mcp/tokens";
import { withinLimit } from "@/lib/rate-limit";

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "POST, OPTIONS",
  "access-control-allow-headers": "authorization, content-type, accept, mcp-protocol-version, mcp-session-id, last-event-id",
  "access-control-expose-headers": "www-authenticate, mcp-session-id",
};

const withCors = (res: Response) => {
  const out = new Response(res.body, res);
  for (const [k, v] of Object.entries(CORS)) out.headers.set(k, v);
  return out;
};

const unauthorized = (message: string) =>
  Response.json({ jsonrpc: "2.0", error: { code: -32001, message }, id: null }, { status: 401 });

const mcpHandler = createMcpHandler(({ authInfo }) => buildMcpServer(authInfo!.extra as McpContext), {
  maxRequestBodySize: 25 * 1024 * 1024, // base64 de até 15 MB + folga
  onerror: (e) => console.error("[mcp]", e.message),
});

async function serve(req: Request, ctx: McpContext | null, clientId: string) {
  if (!ctx) return unauthorized("Conta sem acesso ao Postador.");
  if (ctx.perMinute && !(await withinLimit(`mcp:${ctx.workspaceId}`, ctx.perMinute, 60)))
    return Response.json({ jsonrpc: "2.0", error: { code: -32029, message: "Muitas chamadas em pouco tempo. Espere um minuto e tente de novo." }, id: null },
      { status: 429, headers: { "retry-after": "60" } });
  return mcpHandler.fetch(req, { authInfo: { token: "", clientId, scopes: ["postador"], extra: ctx } });
}

const viaOAuth = requireMcpAuth(
  auth,
  async (req, claims) => serve(req, await mcpContextFor(String(claims.sub)), String(claims.azp ?? "oauth")),
  { resource: MCP_RESOURCE },
);

export async function POST(req: Request) {
  const header = req.headers.get("authorization") ?? "";
  const bearer = header.match(/^Bearer\s+(.+)$/i)?.[1]?.trim();
  if (bearer?.startsWith(PERSONAL_TOKEN_PREFIX)) {
    const owner = await resolveMcpToken(bearer);
    if (!owner) return withCors(unauthorized("Token inválido ou apagado. Crie outro em https://postador.site/app/mcp."));
    const ctx = await mcpContextFor(owner.userId, owner.workspaceId);
    return withCors(await serve(req, ctx, `token:${owner.tokenId}`));
  }
  return withCors(await viaOAuth(req));
}

// Sem sessões: GET (stream do servidor) e DELETE não existem neste modo.
const notAllowed = () => withCors(new Response("Method not allowed.", { status: 405, headers: { allow: "POST, OPTIONS" } }));
export const GET = notAllowed;
export const DELETE = notAllowed;
export const OPTIONS = () => new Response(null, { status: 204, headers: CORS });
