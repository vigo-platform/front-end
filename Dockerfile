# syntax=docker/dockerfile:1

FROM node:22-alpine AS builder

# Chromium is used only in the build stage to pre-render public routes into static HTML.
# The final nginx image stays lightweight and contains no browser or Node runtime.
RUN apk add --no-cache chromium

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

ARG VITE_API_BASE_URL=""
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}

ARG VITE_SITE_URL="https://vigoapp.ir"
ENV VITE_SITE_URL=${VITE_SITE_URL}

ARG PRERENDER_API_BASE_URL=""
ENV PRERENDER_API_BASE_URL=${PRERENDER_API_BASE_URL}

ENV CHROME_PATH=/usr/bin/chromium-browser
ENV PRERENDER_REQUIRED=1

RUN npm run build

FROM nginxinc/nginx-unprivileged:stable-alpine AS runtime

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/ || exit 1
