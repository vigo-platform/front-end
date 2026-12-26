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
