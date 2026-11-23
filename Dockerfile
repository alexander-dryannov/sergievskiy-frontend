# --- Build stage: compiles the Quasar SPA into /app/dist/spa ---
FROM node:24-alpine AS build

# pnpm is pinned to the version used locally (corepack ships with node)
RUN corepack enable && corepack prepare pnpm@12.21.0 --activate

WORKDIR /app

# Copy the source before installing: the postinstall script `quasar prepare`
# reads quasar.config.ts and fails without it.
COPY . .
RUN pnpm install --frozen-lockfile

RUN pnpm build

# --- Runtime stage: nginx serves the static SPA ---
FROM nginx:1.29-alpine AS runtime

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/spa /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1/ || exit 1
