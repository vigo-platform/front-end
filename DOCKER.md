# Frontend Docker deployment

The frontend image is published as `logtaha/vigo-front-end`.

## Network requirement

The frontend Compose project is intentionally independent from the backend Compose file. It joins the external Docker network used by the `gateway` service in `vigo-platform/development`.

The default network name below assumes the backend Compose project name is `development`:

```text
development_app-network
```

Start the backend Compose stack first, then verify the actual network name:

```bash
docker network ls --format '{{.Name}}' | grep app-network
```

If the listed name differs, set `VIGO_DOCKER_NETWORK` to that exact name when running the frontend Compose commands.

## Build and run locally

Run these commands from the frontend repository root:

```bash
docker compose -f compose.yml up -d --build
```

The frontend is exposed on port `3001` by default. Set `FRONTEND_PORT` to change the host port.

The image now uses an unprivileged Node.js HTTP server on the same container port **8080**, serving Vite assets, rendering public coach/plan pages, and forwarding `/api/` to `http://gateway:8080` on the shared Docker network (the previous Nginx gateway contract). The existing browser API configuration remains unchanged. The Docker build does not need Chromium or a live backend. Home and coach application HTML are pre-rendered; authenticated workspaces remain CSR and noindex.

## Run the published image

To use an image already published to Docker Hub instead of building locally:

```bash
docker compose -f compose.yml pull front-end
docker compose -f compose.yml up -d --no-build
```

Set `FRONTEND_TAG` to select a version instead of `latest`.

## Docker Hub publishing

The GitHub Actions workflow follows the Auth service release triggers:

- Push a version tag such as `1.2.0` to publish that tag and `latest`.
- Push `build-and-push` to publish a commit-SHA tag.
- Push `build-and-push-1.2.0` to publish `1.2.0` and `latest`.
- Run **Docker Build & Push** manually. An empty tag publishes `sha-<short-sha>`; a supplied tag publishes that tag and `latest`.

The workflow uses the repository secrets `DOCKERHUB_USERNAME` and `DOCKERHUB_TOKEN`.

## Build-time feature flags

Both `VITE_COACH_FINANCE_ENABLED` and `VITE_DYNAMIC_PROGRAM_ENABLED` default to `true` in production Docker builds. No GitHub Actions variables are required to enable them. The backend contracts must be deployed and verified; if a backend feature is unavailable, explicitly set the corresponding repository Actions variable (Settings → Secrets and variables → Actions → Variables) to `false` before triggering Docker Build & Push. The workflow summary lists the values supplied to the image build.

For a local Docker build, both features are also enabled by default. Override either flag in the frontend repository's `.env` or in the shell if needed; for example, to disable both:

```bash
VITE_COACH_FINANCE_ENABLED=false VITE_DYNAMIC_PROGRAM_ENABLED=false docker compose -f compose.yml up -d --build
```

Both flags are compiled into the browser and SSR bundles by Vite. Setting them in `env_file` on a server that only pulls a prebuilt image, or restarting its container, does not enable them. Publish a new image and deploy that exact tag instead.

## SSR and SEO

No additional container, host Node installation, or database access is required. Public coach and plan HTML is generated on each request. The runtime sitemap has a 60-second default refresh interval. Missing public records return 404; temporary upstream outages return 503 without breaking the homepage or static assets.

Existing settings (`VITE_API_BASE_URL`, `VITE_SITE_URL`, `FRONTEND_TAG`, `FRONTEND_PORT`, and `VIGO_DOCKER_NETWORK`) still work. Optional runtime container variables: `SSR_API_BASE_URL` (defaults to `http://gateway:8080`), `GATEWAY_URL` (same default), and `SITEMAP_TTL_MS` (defaults to 60000). No new settings are required for an existing deployment.

Local production verification without Docker: `npm ci`, `npm run lint`, `npm run build`, `npm test`, `npm start`. The HTTP integration tests use a mock gateway; no production backend access is required.
