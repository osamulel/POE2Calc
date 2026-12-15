FROM node:24-bookworm-slim AS workspace
WORKDIR /srv
RUN npm install -g pnpm@11.25.0
COPY --chown=node:node . .

FROM workspace AS backend
RUN --mount=type=cache,target=/root/.local/share/pnpm/store pnpm --filter poe2calc --filter @poe2/api... install --prod --frozen-lockfile
USER node
ENV NODE_ENV=production API_HOST=0.0.0.0
EXPOSE 3001
CMD ["node", "--use-env-proxy", "--import", "tsx", "apps/api/index.ts"]

FROM backend AS worker
CMD ["node", "--import", "tsx", "apps/worker/index.ts"]

FROM workspace AS web-build
ARG API_ORIGIN=http://api:3001
ARG NEXT_PUBLIC_ITEM_ART=on
ENV API_ORIGIN=$API_ORIGIN NEXT_TELEMETRY_DISABLED=1 POE_STANDALONE=1
RUN --mount=type=cache,target=/root/.local/share/pnpm/store pnpm install --frozen-lockfile \
    && pnpm --filter @poe2/web build \
    && cd apps/web \
    && test -f .next/standalone/apps/web/server.js \
    && cp -R public .next/standalone/apps/web/ \
    && cp -R .next/static .next/standalone/apps/web/.next/

FROM node:24-bookworm-slim AS web
WORKDIR /srv
COPY --from=web-build --chown=node:node /srv/apps/web/.next/standalone/ ./
USER node
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000 NEXT_TELEMETRY_DISABLED=1
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
