# Vigo Frontend

Frontend application for the Vigo platform, built with React, TypeScript, and Vite.

## Tech Stack

- React
- TypeScript
- Vite
- ESLint

## Getting Started

### Prerequisites

- Node.js
- npm

### Installation

```bash
npm install
```

### Development

```bash
npm run dev
```

### Production Build

```bash
npm run build
```

### Lint

```bash
npm run lint
```

## Local handoff

The Coach and Athlete previews are available at `/_preview/coach` and
`/_preview/athlete` in Vite development mode. They use isolated sample data.

The Admin screen from PR #11 is mounted behind the Admin role guard. Real
Admin role enforcement, user-status changes, and coach-application review
still require an authorized backend. The Coach delivery queue remains
read-only and disabled by default. Workout drafts are stored in the browser.
