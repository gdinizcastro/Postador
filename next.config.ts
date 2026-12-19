import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Gera um servidor Node enxuto em .next/standalone para a imagem Docker.
  output: "standalone",
  // O worker e o Prisma rodam só no servidor.
  serverExternalPackages: ["@prisma/client", "pg", "bullmq", "ioredis"],
  experimental: {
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
