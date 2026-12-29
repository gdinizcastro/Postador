import type { NextRequest } from "next/server";
import { returnToApp, safePath } from "@/lib/native-app";

// No navegador do celular, depois da conexão de uma rede: volta para o app na mesma página.
export async function GET(req: NextRequest) {
  return returnToApp(safePath(req.nextUrl.searchParams.get("path")), req.headers.get("user-agent"));
}
