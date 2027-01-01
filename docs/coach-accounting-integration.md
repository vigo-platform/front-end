# Coach Accounting API Contract — Vigo User Service

## 1. Business Changes

- All coach financial records are displayed in a single report from three sources: settled Vigo purchases, coach plan assignments, and manually recorded athlete receipts.
- The primary category remains `source = VIGO | MANUAL`. The `MANUAL` category has two subtypes: `manualType = PLAN_ASSIGNMENT | MANUAL_ENTRY`.
- Plan assignments automatically appear in accounting through the existing subscription creation request. No separate finance request or duplicate receipt from the frontend is required. Previous assignments with valid IRR amounts are also included.
- The assignment amount is the contractual plan value (the supplied `amount` or the plan price at assignment time). An assignment alone does not establish that payment was received. To avoid double-counting, it is reported in `planAssignmentAmount` separately from `totalReceivedAmount`. Manual receipts still represent actual payments and are associated with the athlete, not necessarily a particular plan.
- Free assignments (`amount: 0`) also generate a record. Editing the subscription amount or description updates the same record rather than creating a new one. The plan title is the title captured at assignment time. The record date is the assignment creation time, not the program start date.
- Ending, cancelling or soft-deleting a subscription, archiving an athlete, or linking their account does not erase financial history or imply a refund. Assignment records use the current amount and description of the same subscription; amount revision history is not retained.
- The report includes only `IRR` amounts. Test purchases and purchases with unknown settlement classifications are separate from actual revenue. Unsettled purchases are excluded.
- Coaches can only access their own information. The athlete identifier for filtering and recording receipts is `coachAthleteId` (the coach-specific roster ID), not `athleteId` (the user account ID).

## 2. Endpoints

| Method | Path | Changes |
|---|---|---|
| GET | `/api/v1/coaches/me/finance/payments` | Unified report with manual subtypes, filters, sorting, and new chart settings |
| GET | `/api/v1/coaches/me/finance/payments/series` | New; chart data only, without retrieving payment or athlete lists |
| POST | `/api/v1/coaches/me/finance/payments/manual` | Record a manual receipt; existing input retained, new response fields |
| POST | `/api/v1/coaches/me/finance/payments/manual/{receiptId}/reverse` | Reverse a manual receipt; new response fields |
| POST | `/api/v1/coaches/me/athletes/{athleteId}/subscriptions` | New financial reporting behavior; assignment creation contract unchanged |
| PATCH | `/api/v1/coaches/me/subscriptions/{subscriptionId}` | Assignment amount updates are reflected in the financial report; contract unchanged |

Base URL: `https://api.vigoapp.ir`
Service: `User` — No new Gateway route is required.

All requests require the `COACH` role and the `Authorization: Bearer ACCESS_TOKEN` header. JSON requests use `Content-Type: application/json`. Successful responses for all endpoints in this document follow the project's envelope:

```json
{
  "success": true,
  "code": "SUCCESS",
  "message": "Operation successful",
  "messageFa": "\u0639\u0645\u0644\u06cc\u0627\u062a \u0645\u0648\u0641\u0642 \u0628\u0648\u062f",
  "data": {},
  "timestamp": "2027-01-01T10:00:00Z"
}
```

Unless otherwise stated, subsequent examples show only the contents of `data`. Successful finance responses include `Cache-Control: no-store`. Amounts in finance responses are **integer strings in IRR**. Use `BigInt` for exact arithmetic and divide by 10 in the frontend only when displaying amounts in toman.

## 3. Unified Report

```http
GET /api/v1/coaches/me/finance/payments?from=2026-12-01T00:00:00Z&to=2027-01-01T00:00:00Z&source=ALL&granularity=DAY&page=0&size=20
```

No request body. HTTP 200.

### Shared Report and Chart Parameters

| Query parameter | Type / values | Default | Purpose |
|---|---|---|---|
| `from` | ISO-8601 Instant | Required | Inclusive start time |
| `to` | ISO-8601 Instant | Required | Exclusive end time; after `from`, with a maximum range of 366 calendar days in the selected timezone |
| `source` | `ALL`, `VIGO`, `MANUAL` | `ALL` | Primary category |
| `manualType` | `PLAN_ASSIGNMENT`, `MANUAL_ENTRY` | Omit | Manual subtype; use with `source=MANUAL` or `ALL` |
| `coachAthleteId` | Positive Long | Omit | Specific athlete; archived athletes can also be reported |
| `planId` | Positive Long | Omit | Purchases and assignments of this plan only; standalone receipts have no plan |
| `method` | `CASH`, `CARD_TRANSFER`, `BANK_TRANSFER`, `OTHER`, `CHECKOUT`, `ASSIGNMENT` | Omit | Payment or recording method; `ASSIGNMENT` is not an actual payment method |
| `status` | `RECORDED`, `REVERSED`, `SETTLED`, `ASSIGNED` | Omit | Financial record status |
| `settlementKind` | `REAL`, `TEST`, `UNKNOWN` | Omit | Vigo purchases only; omission includes all classifications |
| `granularity` | `DAY`, `WEEK`, `MONTH`, `QUARTER` | `DAY` | Chart bucket size |
| `timezone` | Valid IANA name such as `Asia/Tehran`, `UTC`, `Europe/Berlin` | `Asia/Tehran` | Day, week, month, and quarter boundaries |
| `weekStartsOn` | `MONDAY` through `SUNDAY` | `SATURDAY` | First day of the week; affects only `WEEK` |
| `includeEmpty` | Boolean | `true` | Return empty periods with zero values; `false` returns only periods containing records |

All filters are combined with AND and apply simultaneously to `summary`, `series`, `payments`, and `byAthlete`. Omit optional filters to select all values. Conflicting combinations such as `source=VIGO&manualType=MANUAL_ENTRY` return an empty result. `from/to` are UTC instants; timezone only controls grouping. Calendar months and quarters are Gregorian, even in `Asia/Tehran`. For a Persian calendar date range, the frontend must convert the start and end boundaries to instants; Persian monthly grouping is not implemented in this version.

### Report-Specific Parameters

| Query parameter | Type / values | Default |
|---|---|---|
| `page` | Integer, zero or greater | `0` |
| `size` | Integer, 1–100 | `20` |
| `athletePage` | Integer, zero or greater | `0` |
| `athleteSize` | Integer, 1–100 | `20` |
| `paymentSort` | `NEWEST`, `OLDEST`, `AMOUNT_DESC`, `AMOUNT_ASC` | `NEWEST` |
| `athleteSort` | `RECEIVED_DESC`, `RECEIVED_ASC`, `MANUAL_ACCOUNTING_DESC`, `COUNT_DESC` | `RECEIVED_DESC` |

Payment record and athlete group pagination are independent. If the requested page is out of range, the last valid page is returned (zero for an empty result). Summary and series values are independent of pagination.

### Example Response (`data`)

The following example contains a 3,000,000 IRR assignment and a 2,000,000 IRR manual receipt for a single athlete. Both records occur within the same one-day range.

```json
{
  "currency": "IRR",
  "summary": {
    "totalReceivedAmount": "2000000",
    "manualGrossAmount": "2000000",
    "manualReversedAmount": "0",
    "manualNetAmount": "2000000",
    "vigoRealAmount": "0",
    "vigoTestAmount": "0",
    "vigoUnknownAmount": "0",
    "count": 2,
    "planAssignmentAmount": "3000000",
    "manualAccountingAmount": "5000000",
    "planAssignmentCount": 1,
    "manualEntryCount": 1
  },
  "series": {
    "timezone": "Asia/Tehran",
    "granularity": "DAY",
    "weekStartsOn": "SATURDAY",
    "includeEmpty": true,
    "buckets": [
      {
        "start": "2026-12-27T20:30:00Z",
        "end": "2026-12-28T20:30:00Z",
        "totalReceivedAmount": "2000000",
        "manualGrossAmount": "2000000",
        "manualReversedAmount": "0",
        "manualNetAmount": "2000000",
        "vigoRealAmount": "0",
        "vigoTestAmount": "0",
        "vigoUnknownAmount": "0",
        "count": 2,
        "planAssignmentAmount": "3000000",
        "manualAccountingAmount": "5000000",
        "planAssignmentCount": 1,
        "manualEntryCount": 1
      }
    ]
  },
  "payments": {
    "items": [
      {
        "id": 140,
        "source": "MANUAL",
        "manualType": "MANUAL_ENTRY",
        "recordKey": "MANUAL_ENTRY:140",
        "coachAthleteId": 81,
        "athleteId": null,
        "athleteName": "Ali Rezaei",
        "amount": "2000000",
        "currency": "IRR",
        "method": "CARD_TRANSFER",
        "status": "RECORDED",
        "occurredAt": "2026-12-28T11:00:00Z",
        "paidAt": "2026-12-28T11:00:00Z",
        "createdAt": "2026-12-28T11:05:00Z",
        "note": "Card-to-card transfer received",
        "reversedAt": null,
        "reversalReason": null
      },
      {
        "id": 140,
        "source": "MANUAL",
        "manualType": "PLAN_ASSIGNMENT",
        "recordKey": "PLAN_ASSIGNMENT:140",
        "coachAthleteId": 81,
        "athleteId": null,
        "athleteName": "Ali Rezaei",
        "amount": "3000000",
        "currency": "IRR",
        "method": "ASSIGNMENT",
        "status": "ASSIGNED",
        "occurredAt": "2026-12-28T10:00:00Z",
        "assignedAt": "2026-12-28T10:00:00Z",
        "paidAt": null,
        "subscriptionId": 140,
        "plan": { "planId": 42, "title": "30-day training plan" },
        "note": "Plan assignment"
      }
    ],
    "page": 0,
    "size": 20,
    "totalElements": 2,
    "totalPages": 1
  },
  "byAthlete": {
    "items": [
      {
        "coachAthleteId": 81,
        "athleteId": null,
        "athleteName": "Ali Rezaei",
        "totalReceivedAmount": "2000000",
        "manualGrossAmount": "2000000",
        "manualReversedAmount": "0",
        "manualNetAmount": "2000000",
        "vigoRealAmount": "0",
        "vigoTestAmount": "0",
        "vigoUnknownAmount": "0",
        "count": 2,
        "planAssignmentAmount": "3000000",
        "manualAccountingAmount": "5000000",
        "planAssignmentCount": 1,
        "manualEntryCount": 1
      }
    ],
    "page": 0,
    "size": 20,
    "totalElements": 1,
    "totalPages": 1
  }
}
```

### Vigo Purchase Record Structure

```json
{
  "id": 901,
  "source": "VIGO",
  "manualType": null,
  "recordKey": "VIGO:901",
  "coachAthleteId": 81,
  "athleteId": 204,
  "athleteName": "Ali Rezaei",
  "amount": "5000000",
  "currency": "IRR",
  "method": "CHECKOUT",
  "status": "SETTLED",
  "occurredAt": "2026-12-28T11:00:00Z",
  "paidAt": "2026-12-28T11:00:00Z",
  "settlementKind": "REAL",
  "plan": { "planId": 42, "title": "30-day training plan" },
  "subscriptionActivationStatus": "ACTIVATED"
}
```

`subscriptionActivationStatus` is `ACTIVATED` or `PENDING`, independently of current subscription access. For `VIGO`, `id` is the Order ID; for `MANUAL_ENTRY`, it is the receipt ID; for `PLAN_ASSIGNMENT`, it is the subscription ID. Numeric `id` values may overlap among the three types; **use `recordKey` for React keys and record selection**. Use `occurredAt` for the history date column, as it is present in every type. `paidAt` is intentionally `null` for assignments. `athleteId`, `athleteName`, and (for Vigo purchases) `coachAthleteId` may be `null`. Type-specific fields may be absent from other record types.

### Metric Definitions (Summary, Buckets, ByAthlete)

| Field | Meaning |
|---|---|
| `totalReceivedAmount` | Reported actual receipts: `manualNetAmount + vigoRealAmount` |
| `manualGrossAmount` | Total manually recorded receipts, including reversed receipts (excluding assignments) |
| `manualReversedAmount` | Total reversed manual receipts |
| `manualNetAmount` | `manualGrossAmount - manualReversedAmount` |
| `planAssignmentAmount` | Total plan assignment amounts based on current subscription values; not necessarily received |
| `manualAccountingAmount` | `manualNetAmount + planAssignmentAmount`; combined value of manual records, **not actual revenue or net receivables** |
| `vigoRealAmount` | Total purchases with real settlements |
| `vigoTestAmount` | Total test purchases, excluded from actual receipts |
| `vigoUnknownAmount` | Purchases with settlement evidence but unknown classification, excluded from actual receipts |
| `count` | Number of all matching records, including assignments, test purchases, and reversed receipts |
| `planAssignmentCount` | Number of assignments, including free assignments |
| `manualEntryCount` | Number of manually recorded receipts, including reversed receipts |

Display assignment amounts and actual receipts separately in financial charts and cards. `manualAccountingAmount` may include both a contractual amount and a receipt for the same athlete; do not treat it as profit, receivables, or revenue. Reversing a receipt affects its **original payment date** in the report, not a separate bucket for the reversal date. Use `reversedAt` to display the reversal date.

## 4. Dedicated Chart Endpoint (New)

```http
GET /api/v1/coaches/me/finance/payments/series?source=MANUAL&manualType=PLAN_ASSIGNMENT&from=2026-12-01T00:00:00Z&to=2027-01-01T00:00:00Z&granularity=WEEK&timezone=UTC&weekStartsOn=MONDAY&includeEmpty=false
```

No request body; HTTP 200. Accepts all shared filters in Section 3. Pagination and sorting parameters apply to the full report only and are not required here. This endpoint retrieves only time-series data, not `summary`, `payments`, or `byAthlete`.

Example `data`:

```json
{
  "currency": "IRR",
  "series": {
    "timezone": "UTC",
    "granularity": "WEEK",
    "weekStartsOn": "MONDAY",
    "includeEmpty": false,
    "buckets": [
      {
        "start": "2026-12-28T00:00:00Z",
        "end": "2027-01-01T00:00:00Z",
        "totalReceivedAmount": "0",
        "manualGrossAmount": "0",
        "manualReversedAmount": "0",
        "manualNetAmount": "0",
        "vigoRealAmount": "0",
        "vigoTestAmount": "0",
        "vigoUnknownAmount": "0",
        "count": 1,
        "planAssignmentAmount": "3000000",
        "manualAccountingAmount": "3000000",
        "planAssignmentCount": 1,
        "manualEntryCount": 0
      }
    ]
  }
}
```

`buckets` are always sorted in ascending chronological order. `start/end` are UTC instants, and the first and last buckets are clipped to the requested range. With `includeEmpty=true`, periods without records return zero counts and amounts; with `false`, the result may contain `buckets: []`. A free assignment with zero amount and `count > 0` still produces a bucket. The frontend can plot metrics such as `totalReceivedAmount`, `manualNetAmount`, `planAssignmentAmount`, `vigoRealAmount`, or `count` without sending a separate request for each metric.

## 5. Record a Manual Athlete Receipt

```http
POST /api/v1/coaches/me/finance/payments/manual
```

No query parameters. Request body:

```json
{
  "coachAthleteId": 81,
  "amount": 2000000,
  "currency": "IRR",
  "method": "CARD_TRANSFER",
  "paidAt": "2026-12-28T11:00:00Z",
  "note": "Card-to-card transfer received",
  "idempotencyKey": "07c4cf5d-49ff-45d2-8e02-bb4d04e3df9e"
}
```

| Field | Type / rules |
|---|---|
| `coachAthleteId` | Positive Long; active athlete owned by the coach, whether or not they have an account |
| `amount` | Integer from 1 to 9007199254740991, in IRR |
| `currency` | `IRR` only |
| `method` | Only `CASH`, `CARD_TRANSFER`, `BANK_TRANSFER`, `OTHER`; `CHECKOUT` and `ASSIGNMENT` are prohibited |
| `paidAt` | Instant; cannot be in the future |
| `note` | Optional, maximum 500 characters; blank text becomes null |
| `idempotencyKey` | Required UUID; use a new UUID for each new receipt and the same UUID and body for retries |

HTTP 201 for creation and HTTP 200 for an identical retry. `data` follows the complete `MANUAL_ENTRY` structure in the Section 3 example, including `manualType`, `recordKey`, and `occurredAt`. Reusing a key with different data returns HTTP 409. Do not call manual receipt creation again for a subscription assignment. This endpoint records a receipt only and does not create a subscription.

## 6. Reverse a Manual Receipt

```http
POST /api/v1/coaches/me/finance/payments/manual/{receiptId}/reverse
```

Path parameter: `receiptId`, the positive ID of a **`MANUAL_ENTRY` record**. No query parameters.

```json
{
  "reason": "Incorrect amount recorded",
  "idempotencyKey": "b717b209-9847-412f-bc4b-aed63025ab54"
}
```

`reason`: non-empty text, maximum 500 characters. `idempotencyKey`: required UUID. HTTP 200 for reversal and an identical reversal retry; the receipt is not deleted. `data`:

```json
{
  "id": 140,
  "source": "MANUAL",
  "manualType": "MANUAL_ENTRY",
  "recordKey": "MANUAL_ENTRY:140",
  "coachAthleteId": 81,
  "athleteId": null,
  "athleteName": "Ali Rezaei",
  "amount": "2000000",
  "currency": "IRR",
  "method": "CARD_TRANSFER",
  "status": "REVERSED",
  "occurredAt": "2026-12-28T11:00:00Z",
  "paidAt": "2026-12-28T11:00:00Z",
  "createdAt": "2026-12-28T11:05:00Z",
  "note": "Card-to-card transfer received",
  "reversedAt": "2026-12-28T12:00:00Z",
  "reversalReason": "Incorrect amount recorded"
}
```

Show the reversal button only when `manualType === 'MANUAL_ENTRY' && status === 'RECORDED'`. Do not use this endpoint for plan assignments or Vigo purchases; numeric IDs may overlap across record types. Reversal does not refund any actual bank payment and does not affect subscriptions.

## 7. Plan Assignment (Existing Contract, New Financial Behavior)

```http
POST /api/v1/coaches/me/athletes/{athleteId}/subscriptions
```

`athleteId` in this path is the positive `coachAthleteId`. No query parameters. Example request body:

```json
{
  "planId": 42,
  "assessmentRequired": false,
  "idempotencyKey": "dd835cf1-85d8-4270-ad53-6ca701d726a9",
  "startsAt": "2027-01-01T10:00:00Z",
  "durationDays": 30,
  "amount": 3000000,
  "description": "Plan assignment",
  "basicInfo": { "ageYears": 28, "heightCm": 178, "weightKg": 75 }
}
```

A positive `planId`, Boolean `assessmentRequired`, and `idempotencyKey` are required. `startsAt` is optional (defaults to now), `durationDays` is optional, 1–365 (defaults to plan duration), `amount` is an optional nonnegative integer (defaults to plan price), and `description` is optional, up to 2,000 characters. If assessment is not required, basic information is mandatory: age 1–120 years, height 30–300 cm, and weight 1–700 kg. When assessment is required, the coach must not submit basic information.

HTTP 201; an identical assignment retry also returns HTTP 201 and the same `subscription_id`. Example `data` under the existing summary contract:

```json
{
  "subscription_id": 140,
  "athlete_id": null,
  "athlete_display_name": "Ali Rezaei",
  "plan_id": 42,
  "plan_title": "30-day training plan",
  "subscription_status": "ACTIVE",
  "starts_at": "2027-01-01T10:00:00Z",
  "ends_at": "2027-01-31T10:00:00Z",
  "delivery_status": "WAITING_FOR_PROGRAM",
  "program_revision": 0,
  "program_assigned_at": null,
  "roster_athlete_id": 81,
  "assessment_status": "NOT_REQUIRED",
  "can_send_program": true,
  "source": "COACH_ASSIGNED",
  "account_linked": false,
  "workflow_status": "WAITING_FOR_PROGRAM",
  "shared_file_available": false,
  "required_services": ["WORKOUT"],
  "draft_services": [],
  "missing_services": ["WORKOUT"],
  "published_services": [],
  "can_publish": false,
  "amount": 3000000,
  "currency": "IRR",
  "duration_days": 30,
  "description": "Plan assignment",
  "program_source": null,
  "basic_info_status": "COMPLETED",
  "basic_info_responder": "COACH",
  "scheduled_ends_at": "2027-01-31T10:00:00Z",
  "ended_at": null,
  "end_reason": null,
  "can_end": true
}
```

Workflow statuses and publishing permissions depend on timing, assessment, and subscription services; the example illustrates the field contract. A successful assignment means a `PLAN_ASSIGNMENT` record with the same `subscription_id` exists in the financial report. Invalidate the finance report cache after success.

### Edit an Assignment

```http
PATCH /api/v1/coaches/me/subscriptions/{subscriptionId}
```

`subscriptionId`: positive Long; no query parameters. Request body:

```json
{
  "amount": 3500000,
  "description": "Corrected assignment amount"
}
```

Both fields are optional: `amount` is a nonnegative integer and `description` is limited to 2,000 characters. Only coach-assigned subscriptions can be edited, subject to existing restrictions. HTTP 200 returns the same summary structure above with the updated amount and description. The financial record date and ID remain unchanged. Refresh the financial report after editing.

The subscription cancellation, ending, and deletion endpoints (`PATCH .../{subscriptionId}/cancel`, `PATCH .../{subscriptionId}/end`, `DELETE .../{subscriptionId}`) have no contract changes and do not delete or reverse financial history.

## 8. Errors

Business errors use the usual project envelope (`success: false`, `code`, `message`, `messageFa`, `data`, `timestamp`). For validation errors, `data` may contain a list of FieldIssue objects. Security responses follow SecurityConfig.

| HTTP | Code | Meaning |
|---|---|---|
| 400 | `VALIDATION_FAILED` | Missing required input, invalid enum, type, or field constraint |
| 400 | `INVALID_REQUEST` | Invalid date range, timezone, receipt method, or receipt date |
| 401 | `UNAUTHORIZED` | Invalid or missing token |
| 403 | `FORBIDDEN` | Unauthorized role or unapproved coach |
| 404 | `NOT_FOUND` | Athlete, receipt, or subscription does not exist or is not owned by the coach; recording a receipt for an archived athlete also returns 404 |
| 409 | `IDEMPOTENCY_CONFLICT` | Receipt creation/reversal key has already been used with a different request |
| 409 | `PAYMENT_ALREADY_REVERSED` | Attempt to reverse again using a different request |
| 409 | `ASSIGNMENT_KEY_REUSED` | Assignment key has already been used with a different request |
| 409 | `SUBSCRIPTION_OVERLAP` | Overlapping subscription |
| 409 | `SUBSCRIPTION_CLOSED`, `SUBSCRIPTION_DELETED`, `NOT_COACH_ASSIGNED` | Existing subscription restrictions |
| 409 | `PLAN_ARCHIVED`, `PLAN_INACTIVE`, `PLAN_SERVICES_MISSING`, `ASSESSMENT_DISABLED`, `ASSESSMENT_SCOPE_UNAVAILABLE` | Assignment restrictions |
| 400 | `BASIC_INFO_REQUIRED`, `BASIC_INFO_ATHLETE_ONLY`, `INVALID_SUBSCRIPTION_PERIOD` | Invalid assignment basic information or scheduling |
| 503 | `FINANCE_REPORT_UNAVAILABLE` | Temporary report or database unavailability; no partial report or fabricated zero totals are returned |

## 9. Frontend Checklist

1. Display three financial record labels: "Vigo Purchase", "Manual Payment — Plan Assignment", and "Manual Payment — Manual Entry".
2. Display `manualAccountingAmount` only as the combined value of manual records, and `totalReceivedAmount` as actual receipts. Show assignment amounts separately.
3. Use the manual receipt form only for actual athlete payments; do not add a `/manual` request to the assignment flow.
4. Use `recordKey` as the record key and `occurredAt` as the row date. For assignments, `subscriptionId` can be used to navigate to the subscription details.
5. Use `/series` to change chart settings; ensure the full report and chart remain consistent when primary filters change.
6. Invalidate the relevant coach and athlete finance query caches after creating or editing assignments, recording manual receipts, or reversing receipts.
7. Use distinct labels for test/unknown settlements and reversed receipts. Reversed receipts and assignments cannot be reversed through the receipt endpoint.
8. Use integer IRR strings and `BigInt` for amounts; do not confuse the roster athlete ID with the user account ID.

Migration: `V41__coach_finance_assignments.sql` (no backfill or synthetic receipt creation). Bruno: `api-collection/service/Coach Finance/`.

Before deployment, run the migration and finance integration tests against PostgreSQL. In the current environment, Java execution/compilation and API and service tests were possible, but embedded PostgreSQL execution was blocked by Windows restrictions on running `initdb.exe`.
