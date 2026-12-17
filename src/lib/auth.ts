import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { admin, twoFactor } from "better-auth/plugins";
import { db } from "./db";
import { env, BASE_URL } from "./env";
import { sendEmail } from "./email/brevo";
import { resetPasswordEmail } from "./email/templates";
import { onSignup } from "./notify";
import { trialEnd } from "./plans";

export const auth = betterAuth({
  baseURL: BASE_URL,
  secret: env.BETTER_AUTH_SECRET,
  database: prismaAdapter(db, { provider: "postgresql" }),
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
    admin({ bannedUserMessage: "Sua conta está desativada. Fale com contato@postador.site." }),
    nextCookies(),
  ],
});
