import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { db } from "./db";
import { env, BASE_URL } from "./env";

export const auth = betterAuth({
  baseURL: BASE_URL,
  secret: env.BETTER_AUTH_SECRET,
  database: prismaAdapter(db, { provider: "postgresql" }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    // TODO: ligar requireEmailVerification quando o envio de e-mail (SMTP) estiver configurado.
  },
  socialProviders:
    env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
      ? { google: { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET } }
      : {},
  databaseHooks: {
    user: {
      create: {
        // Todo usuário novo ganha um workspace próprio no plano grátis.
        after: async (user) => {
          await db.workspace.create({
            data: {
              name: user.name ? `Workspace de ${user.name}` : "Meu workspace",
              memberships: { create: { userId: user.id, role: "OWNER" } },
            },
          });
        },
      },
    },
  },
  plugins: [nextCookies()],
});
