// Documentos de descoberta (/.well-known) que os conectores MCP leem para achar o login OAuth.
import { BASE_URL } from "../env";
import { MCP_RESOURCE } from "./config";

// RFC 9728: o recurso protegido (/mcp) e quem emite os tokens (o Better Auth em /api/auth).
export function protectedResourceMetadata() {
  return Response.json(
    {
      resource: MCP_RESOURCE,
      authorization_servers: [`${BASE_URL}/api/auth`],
      bearer_methods_supported: ["header"],
      scopes_supported: ["postador"],
      resource_name: "Postador.site",
      resource_documentation: `${BASE_URL}/app/mcp`,
    },
    { headers: { "cache-control": "public, max-age=3600", "access-control-allow-origin": "*" } },
  );
}
