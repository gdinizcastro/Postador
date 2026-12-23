# Imagem única usada pelo app e pelo worker.
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json prisma.config.ts ./
COPY prisma ./prisma
RUN npm ci

FROM node:22-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
# As páginas públicas são geradas no build: para mostrar o X no site, mude para "true" aqui E no .env do servidor.
ARG X_ENABLED=false
ENV X_ENABLED=$X_ENABLED
# Valores fictícios só para o build passar na validação do env.
RUN DATABASE_URL=postgresql://build:build@localhost:5432/build \
    BETTER_AUTH_SECRET=build-secret-build-secret-build-secret \
    TOKEN_ENCRYPTION_KEY=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA= \
    npm run build

FROM node:22-alpine AS run
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
# Worker, migrations e CLI do Prisma
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/src ./src
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/prisma.config.ts /app/package.json /app/tsconfig.json ./
# ffmpeg: tira o primeiro quadro dos vídeos para a miniatura das publicações já publicadas.
RUN apk add --no-cache ffmpeg
# .next/cache precisa ser gravável: é onde o Next guarda as imagens otimizadas (senão refaz a cada visita).
RUN mkdir -p /app/uploads /app/.next/cache && chown node:node /app/uploads && chown -R node:node /app/.next/cache
USER node
EXPOSE 3000
CMD ["node", "server.js"]
