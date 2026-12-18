import { oauthProviderAuthServerMetadata } from "@better-auth/oauth-provider";
import { auth } from "@/lib/auth";

// RFC 8414: metadados do servidor OAuth (issuer = /api/auth). A versão na raiz atende clientes antigos.
export const GET = oauthProviderAuthServerMetadata(auth);
