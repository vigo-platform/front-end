# Dynamic program delivery

Contract source: `vigo-platform/user` main commit `59293824d99909c9252c23208757c507e2ed7b15`, `api-collection/service/Dynamic Program/61–77*.bru`. The DTO and document codec supply the exact response fields and enum/length constraints not enumerated in Bruno. No proposal-only endpoints are used.

## Enable and navigate

- Backend must deploy its dynamic program migration/controller and enable `app.dynamic-program.enabled`.
- Frontend defaults off; set `VITE_DYNAMIC_PROGRAM_ENABLED=true` before `npm run dev` or build. For Docker, pass the build arg (compose supports the environment variable; CI uses the repository Actions variable). Keep both flags coordinated. There is no automatic production rollout.
- Coach: existing Program delivery queue → subscription → Build program / Upload files. Existing dynamic drafts or new structured subscriptions initially open Build program. A coach can continue sending files for individual services. Preview/demo remains on the existing file workflow; no authenticated writes in preview.
- Athlete: existing overview, files, and subscription details. A structured card links to subscription detail where it expands its immutable program. File cards use the existing private link flow. No additional navigation silo is required.

## Bruno mappings

| Bruno | Implementation |
|---|---|
| 61–63 | Overview, entitlements, draft read, whole-content PUT, optimistic draft version, optional submitted assessment revision, server validation and saved summary |
| 64–66 | Exercise, food, supplement catalog with query, categories, exercise equipment, zero-based pagination and custom draft-only item |
| 67 | Read-only saved-draft review, explicit publish, shared expected revision, confirmation of affected services, no Storage call |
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
5. The frontend flag is not an authorization boundary; the service enforces permissions. Do not set production flag until the backend endpoints are enabled.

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
VITE_DYNAMIC_PROGRAM_ENABLED=true VITE_API_BASE_URL=http://127.0.0.1:5187 \
  npm run dev -- --host 127.0.0.1 --port 5187 --strictPort
# In another terminal:
python tests/e2e/dynamic-program-smoke.py
```

Optional: `VIGO_SMOKE_CHROMIUM` specifies an installed Chromium executable; `VIGO_SMOKE_SCREENSHOTS` specifies a local screenshot output directory. The smoke exercises the real delivery components with mocked Bruno responses (three editors, history, conflict/reload, confirmation cancellation and file replacement, publish eligibility, athlete mixed delivery, malformed payload and subscription switch, mobile RTL). It does not open a real signed storage URL or run the backend authorization checks.

## Editor UX, local recovery and validation

- All editor rows have an in-memory identity independent of day number or API position. Reordering an exercise, meal, food or supplement preserves its own controls and catalog search. The strict Bruno PUT remains unchanged; editor identities are symbol properties and do not enter the request.
- Before a save, the UI checks required fields, numerical boundaries, repetitions/duration combinations, decimal precision and enums as described by Bruno and the backend document codec. The API remains authoritative for validation, catalog existence, entitlement, assessment and revision conflicts. Errors are associated with fields via accessible descriptions; the localized summary links to the affected service and field. A server-rejected catalog reference can be replaced without discarding the other values on that row.
- Catalog search receives keyboard focus on open; Escape restores the opener, and picking an item moves focus to the new input. The workout rest default of 60 seconds is the backend's documented codec default, not an added training recommendation.
- A submitted assessment changing while a coach edits can be checked without discarding edits, provided the server draft version and allowed kinds have not changed. The coach must explicitly update or remove the assessment link; no automatic save or relink occurs.
- Explicit navigation and reload retain their confirmation guards. In addition, Back/Forward inside the authenticated coach workspace can recover unsaved edits after remount. The workspace holds these edits only in memory, scoped to the current access-token session and subscription; recovery requires matching server draft version and allowed kinds, and explicit coach action. For an incompatible newer draft, local edits can be reviewed where the kind is still entitled but cannot replace the server version. Confirmed discard clears the recovery, as do successful saves and sign-out. This is not persistent autosave: a full reload, workspace unmount, or login/token change clears recovery. The existing app uses BrowserRouter, so no global history interception or router migration was introduced.

To exercise the legacy file path, restart the same local mock server with `VITE_DYNAMIC_PROGRAM_ENABLED=false`, then run:

```sh
VIGO_SMOKE_LEGACY=1 python tests/e2e/dynamic-program-smoke.py
```

This checks file publication and athlete private-file controls without making a structured-program request. The enabled smoke checks local validation, catalog replacement, reorder, assessment conflict, save and publish conflicts, confirmation cancellation, recovery on browser history and refusal of stale recovery, plus English/Persian and widths from 320 to 1360 CSS pixels. Both modes use mock API responses only.
