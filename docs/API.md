# API reference

Base URL: `http://localhost:4000`

Success:

```json
{ "success": true, "data": {} }
```

Failure:

```json
{ "success": false, "error": { "message": "…", "details": {} } }
```

Protected routes require `Authorization: Bearer <token>`.

## Health and auth

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| GET | `/api/health` | No | Service check |
| POST | `/api/auth/login` | No | Returns JWT and user |
| GET | `/api/auth/me` | Yes | Current session user |

Login body: `{ "email", "password" }`.

## Dashboard

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/dashboard?month=2026-12` | Live KPIs and daily coverage fill |

## Copilot

| Method | Path | Role | Purpose |
| --- | --- | --- | --- |
| POST | `/api/copilot/chat` | Any signed-in user | Read-only grounded answer for one planning month |

Body: `{ "month": "2026-12", "message": "…", "history": [{ "role": "user" | "assistant", "content": "…" }] }`.

`history` is optional and capped at 12 turns. The reply is `{ month, reply, source, provider, citations, scope }`.

`source` is `ai` when Gemini or OpenRouter answers with tool results, otherwise `deterministic_fallback`. Pod Leads receive answers scoped to their pod. The endpoint does not change roster, leave, or publication state.

Optional server keys: `GEMINI_API_KEY`, then `OPENROUTER_API_KEY`. If both are missing or time out, the deterministic engine answers from the live snapshot.

## Master data

| Method | Path | Role | Purpose |
| --- | --- | --- | --- |
| GET | `/api/pods` | Any signed-in user | Pods with lead, members, brands |
| POST | `/api/pods` | OPS_MANAGER | Create pod |
| PATCH | `/api/pods/:id` | OPS_MANAGER | Update pod or lead |
| GET | `/api/processes` | Any | List processes |
| POST | `/api/processes` | OPS_MANAGER | Create process |
| PATCH | `/api/processes/:id` | OPS_MANAGER | Update process |
| GET | `/api/employees` | Any | Employees with pod, skills, assignments |
| POST | `/api/employees` | OPS_MANAGER | Create employee and skills |
| PATCH | `/api/employees/:id` | OPS_MANAGER | Update employee and replace skills |
| DELETE | `/api/employees/:id` | OPS_MANAGER | Mark inactive |
| GET | `/api/brands` | Any | Brands with rules and assignments |
| POST | `/api/brands` | OPS_MANAGER | Create brand |
| PATCH | `/api/brands/:id` | OPS_MANAGER | Update brand |
| POST | `/api/rules` | OPS_MANAGER | Create or update brand-process rule |
| POST | `/api/assignments` | OPS_MANAGER | Create primary or backup assignment |

## Availability

| Method | Path | Role | Purpose |
| --- | --- | --- | --- |
| GET | `/api/holidays` | Any | Public holidays |
| POST | `/api/holidays` | OPS_MANAGER | Add holiday |
| GET | `/api/leaves?status=` | Any | Leave requests |
| POST | `/api/leaves` | Any | Create pending leave |
| POST | `/api/leaves/:id/preview` | Any | Current roster metrics before approval |
| POST | `/api/leaves/:id/approve` | OPS_MANAGER or POD_LEAD | Approve and revalidate roster |
| POST | `/api/leaves/:id/reject` | OPS_MANAGER or POD_LEAD | Reject request |
| GET | `/api/availability?month=&employeeId=` | Any | Employee roster days |

## Rosters

| Method | Path | Role | Purpose |
| --- | --- | --- | --- |
| GET | `/api/rosters/:month?view=&filterId=` | Any | Entries, coverage, conflicts, metrics |
| POST | `/api/rosters/:month/generate` | OPS_MANAGER | Generate a new draft version |
| GET | `/api/rosters/:month/compare` | Any | Compare three strategies without saving |
| PATCH | `/api/rosters/:month/entry` | OPS_MANAGER or POD_LEAD | Manual cell override |
| POST | `/api/rosters/:month/assign-backup` | OPS_MANAGER or POD_LEAD | Assign backup coverage |
| GET | `/api/rosters/:month/recommendations` | Any | Ranked backups for a slot |
| POST | `/api/rosters/:month/transition` | Signed-in user | Review, approve, publish, reopen |
| GET | `/api/rosters/:month/export.csv` | Any | CSV download |
| GET | `/api/rosters/:month/export.xls` | Any | Excel-compatible workbook download |

`view` values: `company`, `pod`, `brand`, `process`, `employee`.

Generate body: `{ "strategy": "BALANCED" | "COVERAGE_FIRST" | "PREFERENCE_FIRST" }`.

Entry patch body: `{ employeeId, date, status, assignedBrandId?, assignedProcessId?, notes? }`.

Backup body: `{ date, brandId, processId, employeeId }`.

Transition body: `{ "action": "SUBMIT_REVIEW" | "POD_APPROVE" | "OPS_APPROVE" | "PUBLISH" | "REOPEN" | "REJECT", "comment"? }`.

## Admin

| Method | Path | Role | Purpose |
| --- | --- | --- | --- |
| GET | `/api/audit` | OPS_MANAGER | Latest 200 audit rows |
| POST | `/api/admin/reset-seed` | OPS_MANAGER | Restore the demo dataset |
