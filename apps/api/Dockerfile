# =============================================================================
# DesignBridge AI Core API — production Docker image.
#
# Multi-stage build:
#   1. `deps`    — install production + dev deps (cached layer)
#   2. `builder` — generate Prisma client + compile TypeScript
#   3. `runner`  — slim runtime image with only production deps + dist
#
# Mirrors the containerization strategy in §10.3.
# =============================================================================

# ---------- Stage 1: deps ----------
FROM node:22-alpine AS deps
RUN apk add --no-cache libc6-compat
RUN corepack enable && corepack prepare pnpm@11.8.0 --activate

WORKDIR /app

# Copy workspace manifests first to leverage Docker layer caching.
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml* .npmrc ./
COPY apps/api/package.json ./apps/api/
COPY packages/eslint-config/package.json ./packages/eslint-config/
COPY packages/shared-types/package.json ./packages/shared-types/

RUN pnpm install --frozen-lockfile

# ---------- Stage 2: builder ----------
FROM node:22-alpine AS builder
RUN corepack enable && corepack prepare pnpm@11.8.0 --activate

WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=deps /app/packages/*/node_modules ./packages/

COPY package.json pnpm-workspace.yaml .npmrc ./
COPY tsconfig.base.json ./
COPY apps/api ./apps/api
COPY packages ./packages

# Generate the Prisma client before compiling TypeScript so that the
# generated `@prisma/client` types are available to tsc.
RUN pnpm --filter @designbridge/api exec prisma generate

ENV NODE_ENV=production
RUN pnpm --filter @designbridge/shared-types build
RUN pnpm --filter @designbridge/api build

# Prune dev dependencies for the runtime image.
RUN pnpm install --frozen-lockfile --prod

# ---------- Stage 3: runner ----------
FROM node:22-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3001

# Non-root user for security (§13.1).
RUN addgroup -g 1001 -S nodejs && adduser -S designbridge -u 1001 -G nodejs

COPY --from=builder --chown=designbridge:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=designbridge:nodejs /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=builder --chown=designbridge:nodejs /app/apps/api/dist ./apps/api/dist
COPY --from=builder --chown=designbridge:nodejs /app/apps/api/prisma ./apps/api/prisma
COPY --from=builder --chown=designbridge:nodejs /app/packages/shared-types/dist ./packages/shared-types/dist
COPY --from=builder --chown=designbridge:nodejs /app/package.json /app/pnpm-workspace.yaml ./

USER designbridge

EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3001/v1/health || exit 1

CMD ["node", "apps/api/dist/server.js"]
