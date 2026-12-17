# Frontend Docker deployment

The frontend image is published as `logtaha/vigo-front-end`.

## Build and run locally

The frontend sends API requests directly to `VITE_API_BASE_URL`. The default is:

```text
https://api.vigoapp.ir
```

You can override it at build time by setting `VITE_API_BASE_URL` in your environment or `.env` file.

Build and start the frontend:

```bash
docker compose -f compose.yml up -d --build
```

The frontend is exposed on port `3001` by default. Set `FRONTEND_PORT` to change the host port.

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
