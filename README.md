# Vigo Frontend

Frontend application for the Vigo platform, built with React, TypeScript, and Vite.

## Tech Stack

- React
- TypeScript
- Vite
- ESLint

## Getting Started

### Prerequisites

- Node.js 22 (current patch release)
- npm

### Installation

```bash
npm ci
```

### Development

```bash
npm run dev
```

### Production Build

```bash
npm run build
npm start
```

The production server serves public coach and plan pages using SSR, generates the sitemap at runtime, and serves the private workspaces as a Vite SPA. Build does not require the backend. For existing Docker deployments, see [DOCKER.md](DOCKER.md).

### Lint

```bash
npm run lint
```

### Tests

```bash
npm run lint
npm run build
npm test
```

The SSR integration test uses a mock gateway; no production API or Docker daemon is needed.
