# Coach finance — Sprint 05 frontend handoff

Baseline: `coach-accounting-proposal-v0.3.html`, sections 05, 05A and 06. This is a working contract, not evidence that the services have been deployed.

## Enable and test

- The frontend defaults to enabled in development and production. Set `VITE_COACH_FINANCE_ENABLED=false` if the finance backend contracts are not deployed. Docker and GitHub Actions builds also default to enabled; override the flag at build time or via an optional repository Actions variable. Setting it only in a deployed container does not change the compiled feature.
- Sign in as a coach and open `/coach/finance`. The athlete detail dialog also links to `/coach/finance?athleteId=<roster-id>`.
- Existing preview workspace is deliberately excluded from real financial requests.
- `npm test` includes the finance contract, amount, period and translation tests. `npm run lint` and `npm run build:spa` are the normal frontend checks.

## Scope

Separate User manual receipts and Order simulated checkout history, matching filters, summaries, day/week/month series, athlete groups, record creation and single reversal with a reason. No real refund, subscription mutation, fees, payout, export, or combined revenue. Dates use Tehran time and Gregorian report month boundaries. Amount display is exact toman, including a tenth of a toman where necessary. Mutation retry keeps the original UUID in the dialog; uncertain responses lock the payload until retry or cancellation, with a history-check warning.

## Integration checklist (pending real backend)

- Confirm all ten routes in OpenAPI/Bruno, field names, bilingual envelope, error codes, feature flags, pagination and summary counts. Client uses page/size; optional cursor can be added independently.
- Confirm the online DTO extends the existing purchase `OrderDetails` model (`orderId`, original `plan` quote, `athleteId`, `settledAt`, `subscriptionActivationStatus`, `settlementKind`). In particular, agree on display names, receipt note and reversal reason fields. Missing names fall back to explicit IDs; manual rows can resolve existing authorized roster details, bounded to visible pages.
- Confirm integer IRR row amounts and safe integer input cap, decimal-string aggregates, exact ISO instants, date limit, and Gregorian report months; server must enforce validation/ownership/idempotency and calendar bucket boundaries.
- Verify identical replay returns 200 with a receipt envelope, new writes return 201, conflict returns 409. Confirm gateway no-store responses and that backend flags/role policies are enabled.
- Verify unlinked and archived athletes, both sources independently unavailable, filtering/no stale results, status-only list filtering, stable pagination, zero-filled buckets, and series/group totals against source summary. Ensure manual changes do not mutate orders or subscriptions.
- Run end-to-end checks with deployed test backend and visual checks on authenticated desktop/mobile, both languages and themes. Do not enable production until integration and acceptance pass.
