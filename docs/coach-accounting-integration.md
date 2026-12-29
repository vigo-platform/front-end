# Coach finance — Sprint 05 frontend handoff

Baseline: `coach-accounting-proposal-v0.3.html`, sections 05, 05A and 06. This is a working contract, not evidence that the services have been deployed.

## Enable and test

- Finance is a core authenticated frontend feature. Deploy and verify the corresponding backend contracts before releasing the frontend.
- Sign in as a coach and open `/coach/finance`. The athlete detail dialog also links to `/coach/finance?athleteId=<roster-id>`.
- Existing preview workspace is deliberately excluded from real financial requests.
- `npm test` includes the finance contract, amount, period and translation tests. `npm run lint` and `npm run build:spa` are the normal frontend checks.

## Scope

Separate User manual receipts and Order simulated checkout history, matching filters, summaries, day/week/month series, athlete groups, record creation and single reversal with a reason. No real refund, subscription mutation, fees, payout, export, or combined revenue. Dates use Tehran time and Gregorian report month boundaries. Amount display is exact toman, including a tenth of a toman where necessary. Mutation retry keeps the original UUID in the dialog; uncertain responses lock the payload and disable dialog cancellation until a confirmed replay. A later rejected request does not prove that the first write failed. This protection is limited to the open dialog/session; it is not durable reconciliation after a page reload.

## Verification status

Checked source repositories (read-only): central `api-contracts` main
`94199fb`, User main `aa673f7`, Order main `dbb400c`, Gateway main
`5861512` and deployment development `2f4c07c`. The available User/Order
Bruno collections and published OpenAPI did not include the ten proposed
finance endpoints. No matching finance branch was visible. The frontend
therefore deliberately uses the proposal as a **provisional** contract;
neither the presence nor the response shapes of the deployed endpoints have
been confirmed. No live requests were made. Deployment of these APIs is a
release prerequisite.

Finance uses the same themed `FilterSelect` as the coach roster and structured
program editor. Identical read errors are grouped into a single warning card,
listing every affected section and retaining all retry callbacks; differing
status/code/message diagnostics remain distinct. The card does not convert
unavailable data into zero or alter the authorization policy. Calendar
month/year/hour/minute menus also use the shared select.

Each source and section reports its own localized error, safe code and actual
HTTP status where available. Malformed successful responses are displayed
as `INVALID_FINANCE_RESPONSE` (client-side, no fabricated HTTP status);
missing or inconsistent amounts are not converted to zero. Decimal-string
aggregates, row amounts, receipt identifiers, pagination, classification,
and nonoverlapping series coverage are validated. Write responses also
confirm the receipt identity and original requested fields. A malformed
success remains uncertain and retry retains the same idempotency key.
The provisional online row shape and all validation assumptions must be
checked against the final backend contract.

With Python Playwright, Chromium and the frontend dependencies installed:

```sh
bash tests/e2e/run-dynamic-program-smoke.sh finance
```

This runs the actual finance UI with synthetic User and Order responses:
partial source failure/retry, exact displayed amounts, report filters,
receipt create/reverse replay after malformed success, unlinked athlete,
and mobile Persian dark layout. Neither this fixture nor the unit tests
validate deployed authorization or financial record persistence.

## Integration checklist (pending real backend)

- Confirm all ten routes in OpenAPI/Bruno, field names, bilingual envelope, error codes, feature flags, pagination and summary counts. Client uses page/size; optional cursor can be added independently.
- Confirm the online DTO extends the existing purchase `OrderDetails` model (`orderId`, original `plan` quote, `athleteId`, `settledAt`, `subscriptionActivationStatus`, `settlementKind`). In particular, agree on display names, receipt note and reversal reason fields. Missing names fall back to explicit IDs; manual rows can resolve existing authorized roster details, bounded to visible pages.
- Confirm integer IRR row amounts and safe integer input cap, decimal-string aggregates, exact ISO instants, date limit, and Gregorian report months; server must enforce validation/ownership/idempotency and calendar bucket boundaries.
- Verify identical replay returns 200 with a receipt envelope, new writes return 201, conflict returns 409. Confirm gateway no-store responses and that backend flags/role policies are enabled.
- Verify unlinked and archived athletes, both sources independently unavailable, filtering/no stale results, status-only list filtering, stable pagination, zero-filled buckets, and series/group totals against source summary. Ensure manual changes do not mutate orders or subscriptions.
- Run end-to-end checks with deployed test backend and visual checks on authenticated desktop/mobile, both languages and themes. Do not release the frontend to production until integration and acceptance pass.
