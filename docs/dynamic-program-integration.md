# Dynamic program delivery

Contract source: `vigo-platform/user` main commit `aa673f7d8888b99844de5489be3dce7536a2f374`, `api-collection/service/Dynamic Program/61–77*.bru`. The DTO and document codec supply the exact response fields and enum/length constraints not enumerated in Bruno. No proposal-only endpoints are used.

## Enable and navigate

- Backend must deploy its dynamic program migration/controller and enable `app.dynamic-program.enabled` (the `user` service reads `DYNAMIC_PROGRAM_ENABLED=true`). The current User Compose configuration forwards the backend variable, defaulting to false. The backend/deployment owner must explicitly pass the variable into the test service environment or configure the equivalent Spring property. This frontend branch does not modify backend deployment.
- The frontend is always enabled for real authenticated subscriptions. Deploy the corresponding backend and Gateway contracts first; frontend errors are visible rather than hiding the feature.
- Coach: existing Program delivery queue → subscription → each service has an independent Build program / Upload files selector. Current delivery and populated structured draft sections initialize the corresponding method; switching methods retains local edits and selected files. Preview/demo remains on the existing file workflow; no authenticated writes in preview.
- Bruno 67 now accepts explicit selected kinds. The UI publishes only nonempty changed sections selected for Build (including restoration of a FILE delivery) and retains file-selected sections for later editing or removal. Overview 61 supplies per-kind unpublished state; unchanged structured sections are not republished. File-selected draft sections, including partial ones, remain visible for review/removal; method switching does not discard them. File assignment remains independently per service. The UI method choice is local; after reload the current published source takes precedence, with a saved structured section used as the default only for an undelivered service. Unuploaded files recovered within the same workspace remain in file mode. The backend does not persist a separate method-selection field. A file publication changes the shared revision while the structured editor stays mounted; writes are blocked until the coach explicitly refreshes delivery in both panels, which verifies the same draft version/entitlements and retains local edits. File mutations and structured mutations/reloads share a lock. A failed overview or draft read keeps prior selections and the last verified overview, displays its request-specific status and error code, and blocks structured writes until fresh, consistent data is obtained; the legacy file flow remains available when its own detail/catalog reads succeed, with a confirmation before publishing if delivery types cannot be verified.
- Athlete: existing overview, files, and subscription details. A structured card links to subscription detail where it expands its immutable program. File cards use the existing private link flow. No additional navigation silo is required.

## Bruno mappings

| Bruno | Implementation |
|---|---|
| 61–63 | Overview, entitlements, draft read, whole-content PUT, optimistic draft version, optional submitted assessment revision, server validation and saved summary |
| 64–66 | Exercise, food, supplement catalog with query, categories, exercise equipment, zero-based pagination and custom draft-only item |
| 67 | Read-only saved-draft review, explicit selected kinds, shared expected revision, confirmation of affected services, no Storage call |
| 68–69 | Combined immutable revision history; file revisions use existing coach file preview endpoint |
| 70–71 | Athlete per-service `deliveries` dispatch (not top-level `source`), frozen section viewer, FILE signed links; refresh if a download loses the file source |
| 72–74 | Strict payload whitelist; path-addressed issues; reload after stale draft/publish/assessment conflicts, no auto-overwrite |
| 75–77 | Existing role-protected routes and server ownership enforcement; no cross-user caching or draft exposure |

The old local-only workout prototype routes were not modified; this subscription-specific editor does not use or store their fake catalog/drafts. Catalog CRUD, restoration, athlete history, automated generation, tracking and templates are not part of this Bruno collection. Nutrition summaries use backend-calculated values; unknown custom foods are not represented as known zero values. Backend snapshots do not currently include custom meal item notes, so the reader only presents a note when returned in the snapshot.

## Integration checklist

1. On a staging coach account, open a live nutrition-only or combined subscription; save and publish the allowed kinds. Test a fresh version 0 and save a revised draft.
2. Run Bruno 72–77 against staging to confirm validation, stale conflict, and authorization. Attempt a concurrent publish/file assignment from another session before publishing; the frontend should require reload.
3. Publish one structured service and a different file service in either order. The athlete must see both, with only the file showing a signed download. Confirm complete status only after all required services.
4. Verify assessment link/revision, canceled/expired read-only behavior, Persian/English, light/dark, and mobile.
5. The service enforces permissions. Verify the backend endpoints before releasing the frontend.

Local unit tests use API mocks and snapshot rendering, not real athlete data or live writes. A Chromium mock smoke test also exercised the three editors, save/publish, history, conflict/reload and mixed delivery in English and Persian mobile layouts.

## Mixed delivery safeguards and repeatable browser smoke test

- Publishing a saved draft is enabled only for unpublished changes or when one of the draft's **nonempty services** is no longer delivered dynamically. A later unrelated file revision does not enable duplicate publication.
- File publication that replaces a current structured service requires confirmation naming the affected service(s); if the latest source could not be verified, it warns instead of assuming all current deliveries are files.
- API responses used by editors and immutable readers are checked for valid document/section shape, matching subscription, known dynamic kind, revision bounds and unique per-service deliveries. Unsupported or malformed snapshots show a retryable error instead of editable or empty content. Requests and their results are scoped to the current account, subscription and revision.
- The mock browser smoke fixture is dev-only, uses synthetic credentials, and intercepts all API requests. It is not a real-backend integration test.

To repeat locally, install the optional Python Playwright dependency and Chromium (not required for the normal Node test suite), then run these commands from the repository root:

```sh
python -m pip install playwright
python -m playwright install chromium
VITE_API_BASE_URL=http://127.0.0.1:5187 \
  npm run dev -- --host 127.0.0.1 --port 5187 --strictPort
# In another terminal:
python tests/e2e/dynamic-program-smoke.py
```

Optional: `VIGO_SMOKE_CHROMIUM` specifies an installed Chromium executable; `VIGO_SMOKE_SCREENSHOTS` specifies a local screenshot output directory. The smoke exercises the real delivery components with mocked Bruno responses (three editors, history, conflict/reload, confirmation cancellation and file replacement, publish eligibility, athlete mixed delivery, malformed payload and subscription switch, mobile RTL). It does not open a real signed storage URL or run the backend authorization checks.

## Editor UX, local recovery and validation

- Workout and nutrition start without any day; Add day creates the first available number (1–7) in the local draft and selects it immediately. Only existing days are shown in the horizontal navigation; existing sparse day numbers are preserved (no invented calendar dates or extra API fields). Only the selected day is rendered; nutrition also shows only the selected meal’s foods. Supplements are a flat schedule because their DTO uses timing/frequency rather than day numbers. Copy day clones content to an empty slot only.
- Item dialogs hold temporary form values, validate the row, and explicitly apply it to the local draft (with Add & continue for consecutive entries). Closing a changed dialog asks for confirmation; unconfirmed form inputs are not included in recovery. Save draft and Publish are still separate existing server operations. A linked validation error selects the relevant day/meal and opens the exact form and field; the catalog selection and editing stages share one dialog. Preview is a read-only dialog.

- All editor rows have an in-memory identity independent of day number or API position. Reordering an exercise, meal, food or supplement preserves its identity and committed values. The strict Bruno PUT remains unchanged; editor identities are symbol properties and do not enter the request.
- Before a save, the UI checks required fields, numerical boundaries, repetitions/duration combinations, decimal precision and enums as described by Bruno and the backend document codec. The API remains authoritative for validation, catalog existence, entitlement, assessment and revision conflicts. Errors are associated with fields via accessible descriptions; the localized summary links to the affected service and field. A server-rejected catalog reference can be replaced without discarding the other values on that row.
- Catalog search receives keyboard focus on open; Escape restores the opener, and picking an item moves focus to the new input. The workout rest default of 60 seconds is the backend's documented codec default, not an added training recommendation.
- A submitted assessment changing while a coach edits can be checked without discarding edits, provided the server draft version and allowed kinds have not changed. The coach must explicitly update or remove a known outdated assessment link before saving or publishing; no automatic save or relink occurs. An assessment link remains optional.
- Explicit navigation and reload retain their confirmation guards. In addition, Back/Forward inside the authenticated coach workspace can recover unsaved edits after remount. The workspace holds these edits only in memory, scoped to the current access-token session and subscription; recovery requires matching server draft version and allowed kinds, and explicit coach action. For an incompatible newer draft, local edits can be reviewed where the kind is still entitled but cannot replace the server version. Confirmed discard clears the recovery, as do successful saves and sign-out. Unuploaded local file selections also mark the delivery dirty and are recovered on Back/Forward inside the same workspace; successful upload clears that selection, and explicit confirmed departure or sign-out discards it. If Back/Forward unmounts the component during a write, a remount in the same workspace waits for that request to settle before reading server state or enabling new writes. This is not persistent autosave: a full reload, workspace unmount, or login/token change clears recovery. The existing app uses BrowserRouter, so no global history interception or router migration was introduced.

The smoke tests exercise both upload and structured delivery together, including file-first and structured-first publication, service-specific signed-link requests and read-after-write failures. The mock preserves per-service versions.

## Final frontend review

- The dynamic UI uses the existing workspace cards, status/pill patterns, shared buttons, paginated content, skeletons and animated disclosure. No separate styling system, dependencies, storage layer or new backend route was added.
- The overview and draft must agree on subscription, draft version and allowed kinds on initial load, assessment refresh and after a confirmed write. The subscription detail and overview must agree on the shared delivery revision; parent and editor additionally compare draft version, entitlements, assessment and per-service delivery metadata. The athlete keeps valid current deliveries visible with a localized refresh notice when the subscription header revision is stale. A saved response must also return the requested assessment link. If the overview changes after save, the saved result is retained but further editing/publishing requires reloading the server state.
- Response validation rejects duplicate row identities (day number, item position or catalog ID) and unsupported document enum values instead of displaying ambiguous controls or raw translation keys.
- The coach UX refresh keeps the existing catalog filter controls (including native selects where currently used); dashboard-wide dropdown unification is deferred. Editor choices and the optional meal time retain their existing themed controls (the time wire value remains HH:mm or unset).
- Per-service delivery method cards, horizontal progressive day navigation, one visible day and meal, compact item summaries, independent add/edit dialogs, draft preview dialog and the persistent draft action bar are presentation changes. The publication hint uses the same existing publication scope and guards; it does not change request payloads, permissions or revision behavior.
- Keyboard focus moves to the new title when adding a day or meal and to the adjacent row or add control when removing a row. Row actions have localized group labels, and catalog add buttons identify their result via an accessible description. Persian number formatting and bidirectional text isolation are applied to the readers and catalog. Read-only summary rows retain contrast rather than dimming the entire editor.
- The browser fixture now uses the fixed coach frame, sidebar width and independent content scroller used by the real workspace. Its checks exercise **populated** workout, nutrition and supplement editors at narrow and wide sizes in both languages and themes, as well as all three published read-only sections, catalog filters/paging, focus and reduced-motion behavior. The fixture still has synthetic account data and mocked API calls; it does not exercise real login, deployment, actual signed downloads or a manual screen-reader session.

## Repeatable checks before review

The pull-request workflow runs the Chromium smoke fixtures (dynamic programs, the unified finance contract, and subscription actions), lint, production build and Node tests. The wrapper starts a fresh local Vite process, makes the proxy target an unused loopback address, refuses an already occupied port and shuts Vite down after the test. No test account or real API is needed for CI.

Run locally after installing Playwright and Chromium:

```sh
bash tests/e2e/run-dynamic-program-smoke.sh
```

### Read-only integration against a dedicated test API

Once a backend owner supplies an enabled local/test API origin, an active test
subscription and **separate test accounts** for coach and athlete, the following
command checks actual HTTP responses with the production frontend service and
response validators. Set the values in your local shell. Never paste tokens into
chat, commit them, or make them frontend `VITE_*` variables.

Required environment variables:
- `VIGO_TEST_ENV_CONFIRMED=1` — confirm the endpoint and fixture belong to an isolated test environment.
- `VIGO_TEST_API_URL` — exact API origin (HTTPS, or HTTP on loopback; the known production origin is rejected).
- `VIGO_TEST_SUBSCRIPTION_ID` — active test subscription accessible to both test accounts.
- `USER_BEARER_TOKEN` and `USER_ATHLETE_BEARER_TOKEN` — test-only access tokens.
- Optional `VIGO_TEST_FOREIGN_SUBSCRIPTION_ID` — an approved separate test subscription inaccessible to this coach.

```sh
node tests/integration/dynamic-program-readonly.mjs
```

The check covers Bruno 61–62, 64–66, 68–70, 75 and 77, plus 76 with the
optional fixture. It checks consistency across overview/draft, delivery/history,
and coach/athlete views. It refuses non-GET requests and redirects and never
logs tokens, response data or athlete names. Empty catalogs, missing published
revision types and waiting-only subscriptions are reported as partial coverage.
Run it with fixtures that include a populated draft, published structured
content and mixed delivery to exercise those shapes. An active API and
test accounts are still required; the script is **not** a substitute for
Bruno 63, 67, 71–74, real UI sign-in and signed-file tests. Those may create
or publish revisions and must be run only on a designated disposable
subscription. The local automated test uses an ephemeral synthetic HTTP server
to check the runner itself, including malformed response and redirect rejection.

## Final frontend code-review safeguards

- Server field errors now follow stable row identities across reorder and stay
  visible when an unrelated field in the same service changes. Changing the
  affected value or its validation dependency clears the old server error; local
  validation is recomputed and the next save remains authoritative.
- A write with a network error, 5xx, or unusable success response may already
  have reached the server. Keep local edits, report that the result could not be
  confirmed, and require an explicit reload before any further mutation.
  Inactive, inaccessible or missing subscriptions/drafts also require reload.
  A publish confirmation must match the expected nonempty saved service kinds
  and linked assessment revision; the request body remains the Bruno contract.
- On the athlete reader the top-level latest revision/source/kinds must agree
  with the deliveries at that revision. Older services may still be current
  with their own source/revision, so mixed FILE/DYNAMIC remains supported.
  Invalid supplement default units do not populate unsupported choice values.
- Reuse the shared decorative Skeleton inside a localized status announcer.
  Service error tabs, revision controls and athlete file/program actions have
  contextual accessible descriptions. Following a write, focus moves to the
  result only if the initiating control lost/retained focus; field-level issues
  still take precedence. Existing shared buttons, disclosure transitions and
  private-link handling are retained.
- Browser checks exercise Tab/Shift+Tab/Escape, activation via Enter, accessible
  descriptions, and a synthetic committed save with a malformed response. No
  manual screen-reader session, real login, actual publication or signed URL
  download is implied by these checks.

The Gateway catalog-prefix and deployment/feature-flag prerequisites are tracked
in frontend PR #21. Reviewed read-only Gateway main `5861512` (catalog and
coach/user routing), deployment development `2f4c07c` (User example environment
enables dynamic program), and central API contracts main `94199fb` (the
published central spec still lacks the latest selective-publish fields).
The frontend follows the current User Bruno 61/67 DTO instead.
The deployment source is not proof of actual deployed configuration, image
version or behavior. User Bruno 78–86 cover coach-managed catalog CRUD, which
is outside this delivery UI repair; existing catalog lookup remains supported.
Gateway, User and deployment repositories remain unchanged.

The browser fixture tests Bruno 61/67 with explicit `unpublished_kinds`:
publish workout, then nutrition, then supplement separately, keeping both
other saved sections and their independently published revisions intact.
All responses are synthetic. Run both mock suites (or pass `dynamic` /
`finance`) using `tests/e2e/run-dynamic-program-smoke.sh`.
