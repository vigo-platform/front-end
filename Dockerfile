# syntax=docker/dockerfile:1
FROM node:22-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
ARG VITE_API_BASE_URL=""
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}
ARG VITE_SITE_URL="https://vigoapp.ir"
ENV VITE_SITE_URL=${VITE_SITE_URL}
ARG VITE_COACH_FINANCE_ENABLED="true"
ENV VITE_COACH_FINANCE_ENABLED=${VITE_COACH_FINANCE_ENABLED}
ARG VITE_DYNAMIC_PROGRAM_ENABLED="true"
ENV VITE_DYNAMIC_PROGRAM_ENABLED=${VITE_DYNAMIC_PROGRAM_ENABLED}
RUN npm run build && npm prune --omit=dev

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production PORT=8080
COPY --from=builder /app/package.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/dist-server ./dist-server
COPY --from=builder /app/server ./server
COPY --from=builder /app/scripts/seo-sitemap.mjs ./scripts/seo-sitemap.mjs
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/ || exit 1
CMD ["node", "server/index.mjs"]
