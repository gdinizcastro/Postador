import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { admin, jwt, oneTimeToken, twoFactor } from "better-auth/plugins";
import { mcp } from "@better-auth/mcp";
import { cimd } from "@better-auth/cimd";
import { fetchClientMetadataResource } from "@better-auth/cimd/node";
import { db } from "./db";
import { env, BASE_URL } from "./env";
import { sendEmail } from "./email/brevo";
import { resetPasswordEmail } from "./email/templates";
import { onSignup } from "./notify";
import { trialEnd } from "./plans";
import { MCP_RESOURCE, MCP_SCOPES } from "./mcp/config";

export const auth = betterAuth({
  baseURL: BASE_URL,
  secret: env.BETTER_AUTH_SECRET,
  database: prismaAdapter(db, { provider: "postgresql" }),
  // O /token do plugin jwt devolveria um JWT da sessão do navegador; o servidor MCP não precisa dele.
  // As rotas do token de uso único (app de celular) só são usadas pelo servidor, em src/app/api/app/.
  disabledPaths: ["/token", "/one-time-token/generate", "/one-time-token/verify"],
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    resetPasswordTokenExpiresIn: 3600,
    sendResetPassword: async ({ user, url }) => {
      // Sem await: não deixa o tempo de resposta revelar se o e-mail existe.
      void sendEmail({ to: user, ...resetPasswordEmail(user.name, url) }).catch((e) =>
        console.error("[email] falha ao enviar redefinição de senha", e),
      );
    },
    // TODO: ligar requireEmailVerification quando o envio de e-mail (SMTP) estiver configurado.
  },
  socialProviders:
    env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
      ? { google: { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET } }
      : {},
  databaseHooks: {
    user: {
      create: {
        // Todo usuário novo ganha um workspace próprio em teste grátis do Pro (sem cartão).
        after: async (user) => {
          const trialEndsAt = trialEnd();
          await db.workspace.create({
            data: {
              name: user.name ? `Workspace de ${user.name}` : "Meu workspace",
              plan: "TRIAL",
              trialEndsAt,
              memberships: { create: { userId: user.id, role: "OWNER" } },
            },
          });
          await onSignup(user, trialEndsAt);
        },
      },
    },
  },
  plugins: [
    // Verificação em duas etapas por app autenticador (obrigatória para o painel de administração).
    twoFactor({ issuer: "Postador" }),
    // Bloqueio de acesso (usuário desativado não entra) e criação de usuários pelo painel de administração.
    admin({ bannedUserMessage: "Sua conta está suspensa. Fale com contato@postador.site." }),
    // Servidor MCP (/mcp): o Postador vira servidor OAuth 2.1 para conectores do ChatGPT, Claude etc.
    // O jwt assina os tokens de acesso (chaves na tabela jwks, publicadas em /api/auth/jwks).
    jwt({ disableSettingJwtHeader: true }),
    mcp({
      loginPage: "/entrar",
      consentPage: "/autorizar",
      resource: MCP_RESOURCE,
      scopes: [...MCP_SCOPES],
      // allowedScopes explícito: o Prisma não aceita lista nula (o padrão do plugin).
      resources: [{ identifier: MCP_RESOURCE, name: "Postador MCP", allowedScopes: [...MCP_SCOPES] }],
      // Os conectores (Claude, ChatGPT, Cursor...) se registram sozinhos (DCR) ou pelo endereço do
      // documento do cliente (CIMD). O acesso só sai depois que a pessoa entra e clica em "Permitir".
      allowDynamicClientRegistration: true,
      allowUnauthenticatedClientRegistration: true,
      // Apps de computador (Claude Desktop, Cursor) usam retorno em 127.0.0.1: tipo "native" deduzido.
      clientRegistrationDefaultApplicationType: "infer",
      clientRegistrationDefaultScopes: [...MCP_SCOPES],
      clientRegistrationAllowedScopes: [...MCP_SCOPES],
      accessTokenExpiresIn: 60 * 60, // 1 hora; o conector renova com o refresh token
      refreshTokenExpiresIn: 60 * 60 * 24 * 60, // 60 dias sem uso = conectar de novo
    }),
    // App de celular (mobile/): passa a sessão entre o app e o navegador do celular (login com Google,
    // conexão das redes), com um token que vale uma vez só e por poucos minutos. Ver src/lib/native-app.ts.
    oneTimeToken({ expiresIn: 3, storeToken: "hashed", disableClientRequest: true }),
    cimd({ fetchClientMetadataResource, metadataProfile: "mcp-2026-07-28" }),
    nextCookies(),
  ],
});
