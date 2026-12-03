FROM node:22-bookworm-slim AS base
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build && chown -R node:node /app/.next
ENV NODE_ENV=production PORT=3018 HOSTNAME_BIND=0.0.0.0
EXPOSE 3018
USER node
CMD ["./node_modules/.bin/tsx", "server/index.ts"]
