# Build from the repository root: docker build -f apps/api/Dockerfile --target api .
FROM node:24-bookworm-slim AS base
# Prisma's engine needs OpenSSL
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
RUN corepack enable
WORKDIR /repo

FROM base AS build
COPY . .
RUN pnpm install --frozen-lockfile --filter "@studio/api..." --filter lashes-studio
RUN pnpm --filter @studio/db generate
RUN pnpm exec turbo build --filter=@studio/api

# One-off job: applies pending database migrations before the API starts
FROM build AS migrate
CMD ["pnpm", "--filter", "@studio/db", "migrate:deploy"]

FROM build AS pruned
RUN CI=true pnpm install --frozen-lockfile --prod --filter "@studio/api..." && pnpm --filter @studio/api exec node -e "require('@prisma/client')"

FROM base AS api
ENV NODE_ENV=production
COPY --from=pruned --chown=node:node /repo /repo
WORKDIR /repo/apps/api
USER node
EXPOSE 3001
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s CMD ["node", "-e", "fetch('http://127.0.0.1:3001/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["node", "dist/main"]
