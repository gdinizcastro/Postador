import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Gera um servidor Node enxuto em .next/standalone para a imagem Docker.
  output: "standalone",
  // O worker e o Prisma rodam só no servidor.
  serverExternalPackages: ["@prisma/client", "pg", "bullmq", "ioredis"],
  // Os créditos do X viraram uma aba de Plano. O endereço antigo segue em e-mails e no Mercado Pago.
  async redirects() {
    return [{ source: "/app/creditos-x", destination: "/app/plano/creditos-x", permanent: false }];
  },
  experimental: {
    // Dois layouts raiz (português e inglês): a página 404 fica em src/app/global-not-found.tsx.
    globalNotFound: true,
    // Estúdio de IA: fotos de referência enviadas pelo formulário (até 4 fotos de celular).
    // O proxy (src/proxy.ts) também lê o corpo dos pedidos em /app, por isso os dois limites.
    serverActions: { bodySizeLimit: "40mb" },
    proxyClientMaxBodySize: "40mb",
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
