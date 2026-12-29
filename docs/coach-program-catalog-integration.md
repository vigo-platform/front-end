# Coach program catalog — frontend

Route: `/coach/catalog` (coach only; enabled with `VITE_DYNAMIC_PROGRAM_ENABLED=true`). The same catalog and mutations are also available while selecting an exercise, food or supplement in the structured-program editor.

- The three resource types use GET, POST, PATCH and DELETE under `/api/v1/program-catalog/{exercises|foods|supplements}`.
- The authenticated bearer token is used for all calls. Requests never include an owner, scope, coach ID or active state; only the backend's writable fields are submitted.
- The standalone view defaults to the personal catalog. The current GET contract has no scope filter, so the frontend reads matching pages in batches of 100, retains only OWN items, and paginates this in-memory snapshot in groups of 20. The combined view uses regular server pagination. Both use server-side search, category and (for exercise) equipment filters. No authenticated catalog is persisted.
- A successful mutation or possibly committed/stale write invalidates the affected resource type's snapshots and picker caches. A failed or uncertain write is never silently repeated.
- Editing submits only changed fields; optional fields can be cleared with null. Delete is soft on the backend, and the UI explicitly explains its effect on drafts and published programs.
- Published snapshots continue to render their frozen data. A deleted reference returned as `CATALOG_ITEM_NOT_FOUND` can be replaced or removed in the existing structured editor.

The personal-view implementation can use server-side owner filtering instead of scanning if the backend adds that contract in the future.
