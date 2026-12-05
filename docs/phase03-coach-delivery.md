# Phase 03 — Read-only coach delivery pilot

Status: EXPERIMENTAL / NOT RELEASE READY (2026-12-05).
Frontend base: 3e74ccbbe1ff776241ac50bd6f7ace630272a389.
User source: 304735568f008d8e79d9b0edf805ab5f7f418a0f,
SubscriptionProgramController, SubscriptionProgram.Summary, Views.Paged.
GET /api/v1/coaches/me/subscriptions?page=0&size=20 is the only new request.
The Paged envelope uses totalElements/totalPages; rows use snake_case.

## Scope
Reuse AppShell, AuthContext, route guard, i18next, Button/Card/Badge/Skeleton,
and shared HTTP client. Scoped shared semantic palette, not a global A/B choice.
No new dependencies, Figma Make tooling, new routes, mock production data,
backend changes, upload, assignment, payment or notification mutations.
Existing features remain unchanged. No claim of runtime availability.

## Local use (authorized test environment only)
Install the existing lockfile with npm ci, then run:
- npx tsc -b
- npm run lint
- npm run build
- node --experimental-strip-types --test tests/subscription-page.test.mjs (Node 22.16+)

Set VITE_ENABLE_COACH_DELIVERY_QUEUE=true in a local environment file and point
VITE_API_BASE_URL to an approved test Gateway. Default is false. The existing
/coach page shows the pilot only for a non-preview active coach with a session.
Verify real pagination, empty, 401/403, network/503 and malformed response;
test 390/768/1440 at actual viewport widths in Persian/English, light/dark.
Do not assume feature flag is an authorization mechanism; server guards still apply.
Do not enable in deployment without approval.

## Verification
Isolated contract parser: nine Node built-in tests passed on a local copy
(Node 22.16.0); isolated tsc 5.8.3 strict check passed. These are not the
repository's TypeScript 6.0 build or full UI verification.
The sandbox cannot resolve github.com or registry.npmjs.org. Full checkout,
dependency install, project TypeScript check, lint, build, browser QA and
integration tests are not executed. No test script existed in package.json.
The existing workflow publishes Docker images and is not triggered or modified.
Confirm the exact commit and check outputs before merging.

## Stop gate
No evidence of final A/B selection. Inter is not installed in current main;
Manrope/Vazirmatn remain unchanged. Do not extrapolate the pilot to other pages.
Verify User/Gateway rollout; confirm the actual contract and deployment before
enabling secure program upload or assignment. Review current legacy auth token
storage and cross-account local draft storage separately. Do not infer approval
from Phase 02's local approval simulator.
