import { WINDOWS_APP } from "@/lib/desktop";

// Link fixo do instalador do Windows: redireciona para o arquivo atual no servidor de arquivos.
export function GET() {
  return Response.redirect(WINDOWS_APP.file, 302);
}
