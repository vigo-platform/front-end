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

## Core dashboard features

Coach finance and dynamic program delivery are built into the authenticated frontend. They do not require build-time toggles. Deploy the corresponding backend contracts before releasing a new frontend image; API failures are shown in the dashboard. Preview remains isolated from authenticated APIs.

## SSR and SEO

No additional container, host Node installation, or database access is required. Public coach and plan HTML is generated on each request. The runtime sitemap has a 60-second default refresh interval. Missing public records return 404; temporary upstream outages return 503 without breaking the homepage or static assets.

Existing settings (`VITE_API_BASE_URL`, `VITE_SITE_URL`, `FRONTEND_TAG`, `FRONTEND_PORT`, and `VIGO_DOCKER_NETWORK`) still work. Optional runtime container variables: `SSR_API_BASE_URL` (defaults to `http://gateway:8080`), `GATEWAY_URL` (same default), and `SITEMAP_TTL_MS` (defaults to 60000). No new settings are required for an existing deployment.

Local production verification without Docker: `npm ci`, `npm run lint`, `npm run build`, `npm test`, `npm start`. The HTTP integration tests use a mock gateway; no production backend access is required.
