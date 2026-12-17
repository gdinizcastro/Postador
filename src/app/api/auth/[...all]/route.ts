import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/auth";

const handler = toNextJsHandler(auth);

// As rotas de administração do Better Auth (/api/auth/admin/*) ficam fechadas para o navegador:
// o painel /admin chama o servidor direto, depois de conferir o código do app. Assim uma sessão
// sem a confirmação do código não consegue banir, criar ou acessar contas por fora do painel.
const blocked = (req: Request) => new URL(req.url).pathname.startsWith("/api/auth/admin/");
const notFound = () => new Response("Not found", { status: 404 });

export const GET = (req: Request) => (blocked(req) ? notFound() : handler.GET(req));
export const POST = (req: Request) => (blocked(req) ? notFound() : handler.POST(req));
