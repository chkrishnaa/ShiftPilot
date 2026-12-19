# ShiftPilot documentation

This is the complete working documentation for ShiftPilot. Every section of the project is in this one file.

## Contents

1. Product overview
2. Quick start and demo login
3. User guide
4. How ShiftPilot works
5. Architecture
6. Scheduling engine
7. API reference
8. Database
9. Frontend
10. Demo dataset
11. Function reference
12. Tests

## 1. Product overview

ShiftPilot is a workforce scheduling and operations intelligence platform. It plans monthly coverage for multi-brand operations teams. It separates client demand calendars from employee availability, generates a deterministic roster, and keeps every staffing gap visible until a manager resolves it.

The product:

- Signs in Operations Managers and Pod Leads with JWT authentication
- Manages employees, pods, brands, processes, skills, and assignments
- Tracks weekly offs, planned leave, comp-offs, and public holidays
- Generates a monthly roster with three planning strategies
- Shows company, pod, brand, process, and employee views
- Detects hard conflicts and soft preference warnings
- Recalculates coverage when leave is approved after generation
- Recommends backup employees and records every important change
- Blocks publication while unresolved hard conflicts remain

| Layer | Stack |
| --- | --- |
| Frontend | React, Vite, JavaScript, Tailwind CSS, React Router, Lucide, Recharts, React Hook Form, Axios |
| Backend | Node.js, Express, JWT, bcrypt, Zod |
| Database | MySQL, Prisma ORM, migrations, seed scripts |

```text
frontend/     React application
backend/      Express API, scheduling engine, tests, seed runner
database/     Prisma schema and migrations
DOCUMENTATION.md   This complete project documentation
```

## 2. Quick start and demo login

Requirements: Node.js 20+, MySQL or MariaDB, npm.

```bash
mysql -u root -e "CREATE DATABASE IF NOT EXISTS shiftpilot CHARACTER SET utf8mb4;"
copy .env.example .env
copy backend\.env.example backend\.env
copy frontend\.env.example frontend\.env
npm install
cd backend
npx prisma migrate dev --schema=../database/prisma/schema.prisma
npm run seed
npm test
npm start
```

In a second terminal:

```bash
cd frontend
npm run dev
```

Open `http://localhost:5173`. The API runs at `http://localhost:4000`.

| Role | Email | Password |
| --- | --- | --- |
| Operations Manager | `ops@shiftpilot.local` | `Pilot@2026` |
| Aurora Pod Lead | `aurora.lead@shiftpilot.local` | `Pilot@2026` |
| Meridian Pod Lead | `meridian.lead@shiftpilot.local` | `Pilot@2026` |
| Harbor Pod Lead | `harbor.lead@shiftpilot.local` | `Pilot@2026` |
| Summit Pod Lead | `summit.lead@shiftpilot.local` | `Pilot@2026` |

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | MySQL connection string |
| `JWT_SECRET` | Token signing secret |
| `JWT_EXPIRES_IN` | Token lifetime |
| `PORT` | API port, default `4000` |
| `CORS_ORIGINS` | Allowed frontend origins |
| `DEMO_MONTH` | Default planning month |
| `GEMINI_API_KEY` | Optional Copilot provider, tried first |
| `OPENROUTER_API_KEY` | Optional Copilot provider, tried if Gemini is unavailable |
| `VITE_API_URL` | Frontend API origin |

Never commit real secrets.

Deployment:

- Frontend: serve the Vite build and set `VITE_API_URL` to the API origin
- Backend: run Node with `DATABASE_URL`, `JWT_SECRET`, and `CORS_ORIGINS`
- Database: apply migrations with `npx prisma migrate deploy`, then seed if needed

## 3. User guide

ShiftPilot is used by an Operations Manager and four Pod Leads. All screens except login require a valid session.

### Sign in

1. Open `http://localhost:5173/login`.
2. Enter a seeded account and password `Pilot@2026`.
3. The browser stores a JWT and opens the dashboard.

Operations Managers can change master data, generate rosters, approve publication, and view the audit log. Pod Leads can review leave, override roster cells, assign backups, and record pod review.

### Dashboard

The dashboard shows live counts from MySQL and the latest roster:

- total and active employees
- brands, pods, and processes
- monthly coverage percentage
- hard conflicts and soft warnings
- pending leave requests
- roster publication status

If no roster exists, coverage stays empty until a manager generates one.

### Master data

- **Employees**: create or edit people, pod, weekly-off preference, skills, floater flag, and employment status. Delete marks the employee inactive.
- **Brands**: each brand belongs to a pod and has one or more process calendars with minimum staffing.
- **Processes**: CS, ACC, Retention, NDR, Escalations, and custom queues such as QA.
- **Pods**: shows lead, members, brands, and open coverage gaps from the current roster.

### Availability and leave

The Availability screen lists leave and comp-off requests plus public holidays.

Approving a pending request after roster generation immediately updates the employee's roster status for those dates and revalidates coverage. Rejecting a request leaves the roster unchanged.

### Monthly roster

1. Open **Roster**.
2. Click **Generate Roster**, or compare Balanced, Coverage First, and Preference First.
3. Review Coverage pressure, including the desk gap-share chart, and the daily coverage health chart.
4. Switch among Company-wide Matrix, Pod-wise, Brand-wise, Process-wise, and Employee-wise views. Pod-wise shows the pod lead, team, employee matrix, and that pod's brand and process coverage. Process-wise is one Brand · Process matrix.
5. Click a bar on Daily coverage health to list that day's open slots, then open 1-click backup from a gap.
6. Click a person-day cell to override status. The API revalidates the month immediately.
7. Click a GAP or SHORT coverage cell to assign a ranked backup.
8. Export the month as CSV or Excel. Reset Demo restores the seed dataset.

A weekly-off cell does not change when a backup is assigned to someone else. Clicking a person-day cell opens an override for that person and date. Backup assignment starts from a GAP or SHORT coverage cell, or from Resolve on Conflicts. The ranked list offers people who are already working or on backup coverage that day. After Assign, that person's cell for the same date changes to BC and the roster reloads.

Status codes in the grid:

| Code | Meaning |
| --- | --- |
| `W` | Working |
| `WO` | Weekly off |
| `PH` | Public holiday |
| `LV` | Planned leave |
| `CO` | Comp-off |
| `BC` | Backup coverage |

Brand and process views also show daily demand as `working/required`. `0/1` is an uncovered gap. `1/2` is understaffed. `—` means the process is not operating that day.

The sidebar stays on screen while the page scrolls. Close navigation hides it so the roster can use the full width. The button in the top bar opens the menu again.

### Conflicts

Each conflict has a severity, type, date, and plain-English reason. Hard conflicts block publication. Soft warnings record a preferred weekly off that was moved.

Click **Resolve** to see ranked backups, then **Assign** to place one person on backup coverage. The roster revalidates after assignment.

### Approvals

The roster moves through:

1. `DRAFT`
2. `IN_REVIEW`
3. `APPROVED`
4. `PUBLISHED`

Pod review can be recorded by a Pod Lead or Operations Manager. Only an Operations Manager can approve, publish, or reopen. Publish fails if any hard conflict is still open.

### Copilot

The Copilot button stays on every signed-in screen. It answers questions about the live December roster: coverage gaps, employee assignments, leave impact, pod pressure, and publication blockers.

- Type `@` to tag an employee and `/` to tag a brand.
- Answers cite the records they used. Links open the related screen.
- Copilot does not generate, approve, assign, or publish. Those actions stay on their own pages.
- If no AI key is configured, the same chat still answers from the deterministic roster snapshot. The badge reads `Deterministic` instead of `AI`.
- A Pod Lead sees only that pod's people, brands, and gaps.

### Audit log

Operations Managers can inspect login, generation, leave, override, backup, and publication events.

### Live leave-impact demo

1. Sign in as `ops@shiftpilot.local`.
2. Generate the December 2026 roster.
3. Open Availability and approve `LV-07` for Pooja Reddy.
4. Trailmint Outdoors loses coverage on 16–17 December.
5. Open Conflicts, assign a recommended backup, and confirm the gap is recalculated.

## 4. How ShiftPilot works

ShiftPilot answers one operational question: on each day of the month, does every operating brand process have enough trained people?

### Two calendars

**Demand** lives on `BrandProcessRule`. Each brand-process pair has:

- a calendar: always open, daily except holiday, or Monday–Saturday except holiday
- a base minimum staffing number
- optional weekday overrides, where `0` is Monday and `6` is Sunday

**Supply** lives on employees, assignments, leave, holidays, and weekly-off rules. An employee can own more than one brand. If that person is off, every brand they own can open a gap on the same day.

### Generation sequence

When a manager generates a month, the API loads a snapshot from MySQL and runs the engine:

1. Build every date in the month.
2. Choose each employee's weekly-off weekday using the selected strategy.
3. Mark each employee-day as leave, comp-off, public holiday, weekly off, or working.
4. Count primary employees who are working for each brand-process-date.
5. If a slot is short, activate a configured backup who is still working.
6. Recalculate coverage.
7. Write hard and soft conflicts with explanations and backup suggestions.
8. Save entries, conflicts, metrics, and a version record.

Coverage percentage is:

```text
filled required slots / total required slots
```

The engine never invents 100% coverage. Uncovered and understaffed slots stay visible.

### Planning strategies

| Strategy | Behaviour |
| --- | --- |
| `PREFERENCE_FIRST` | Keep every preferred weekly off |
| `BALANCED` | Start from preference, move rotational peers when offs collide |
| `COVERAGE_FIRST` | Prefer the employee's default off, then pick the lowest-demand weekday |

If the assigned off differs from the preferred off, the engine emits a soft `PREFERENCE_OVERRIDDEN` warning.

### After generation

Manual edits, backup assignment, and leave approval do not rebuild the whole month from scratch. They update the affected roster rows, then run coverage and validation again.

Leave approval:

1. Marks the request `APPROVED`.
2. Sets the employee's non-overridden roster days in that range to leave or comp-off.
3. Recalculates coverage for the month.
4. Returns affected brands, processes, conflicts, and metrics.

### Publication rule

A roster can be published only when unresolved hard conflicts equal zero. Soft warnings do not block publication.

### Copilot

Copilot is a read-only layer on top of the same snapshot and latest roster. It looks up coverage, leave, and conflicts, then explains them. When `GEMINI_API_KEY` or `OPENROUTER_API_KEY` is set, the model must call those lookups before answering. Otherwise a deterministic reply uses the same lookups. Chat never writes roster rows.

### What stays with a person

The engine automates generation, configured backup fill, conflict detection, and ranking. Managers still decide leave, cell overrides, which backup to use, and when to publish.

## 5. Architecture

ShiftPilot is three applications that share one MySQL database.

```text
React UI  --Axios/JWT-->  Express API  --Prisma-->  MySQL
                              |
                              +--> pure scheduling engine
```

| Layer | Location | Responsibility |
| --- | --- | --- |
| UI | `frontend/src` | Screens, forms, roster grid, conflict actions |
| HTTP | `backend/src/routes/api.js` | Auth, validation, role checks, JSON responses |
| Services | `backend/src/services` | Snapshot loading, roster persistence, dashboard totals, read-only Copilot answers |
| Engine | `backend/src/engine` | Deterministic scheduling with no Express imports |
| Data | `database/prisma/schema.prisma` | Relational models, enums, indexes |

Request flow:

1. The login page posts email and password.
2. The API verifies the bcrypt hash and returns a JWT.
3. Axios attaches `Authorization: Bearer <token>` to later calls.
4. `requireAuth` loads the user. `requireRole` blocks actions the role cannot perform.
5. Route handlers call services and return `{ success: true, data }`.
6. Errors return `{ success: false, error: { message, details } }`.

`calendar.js`, `scheduler.js`, `validator.js`, and `recommender.js` accept plain objects and a `YYYY-MM` month. They do not read HTTP requests or write SQL. Tests can run the engine in milliseconds.

Persistence rules:

- One latest roster version is used for a month.
- Regenerating a published roster is rejected until it is reopened.
- Manual overrides are preserved during leave impact unless the manager changes them.
- Conflict rows are replaced on every revalidation so the UI always shows the current state.

Security:

- Passwords are stored as bcrypt hashes.
- JWT secret and database URL stay in environment files.
- The frontend never receives database credentials or AI provider keys.
- Copilot keys stay on the API. Chat requests require a JWT.
- Audit rows record actor, action, entity, and payload.

## 6. Scheduling engine

The engine lives in `backend/src/engine`. It is deterministic: the same snapshot and month always produce the same roster.

Weekday convention used everywhere: `0=Monday` … `6=Sunday`.

### Calendar rules

File: `backend/src/engine/calendar.js`

| Calendar | Operates when |
| --- | --- |
| `ALWAYS_OPEN` | Every day, including Sundays and public holidays |
| `DAILY_EXCEPT_HOLIDAY` | Every day except public holidays |
| `MON_SAT_EXCEPT_HOLIDAY` | Monday to Saturday, excluding public holidays |

If a process is closed, required staffing is `0` and the slot status is `NOT_OPERATING`.

If a weekday override exists, that number replaces base `minStaffing`.

### Weekly-off assignment

File: `backend/src/engine/scheduler.js`

1. `PREFERENCE_FIRST` keeps `preferredWeeklyOff`.
2. Other strategies start from preference or default off.
3. Shared queues look at peer offs.
4. The chosen weekday is scored by peer collision, demand, preference, then weekday number.
5. Every matching date in the month becomes a weekly-off candidate.

Employees with an `ALWAYS_OPEN` primary assignment still receive a weekly off. The resulting gap is either filled by a backup or recorded as a hard conflict.

### Daily status priority

For each employee and date:

1. Approved leave or comp-off
2. Public holiday, unless the employee owns an always-open process
3. Weekly off
4. Working

A manual override replaces that status and is preserved later.

### Coverage counting

A person covers a brand-process-date when:

- they have a `PRIMARY` assignment and status `WORKING`, or
- they have status `BACKUP_COVERAGE` and are assigned to that brand and process

Configured backups are applied only when the slot is short and the backup is still `WORKING` with no manual override. A backup can cover only one brand-process on a given day.

| Status | Rule |
| --- | --- |
| `NOT_OPERATING` | Required staffing is 0 |
| `UNCOVERED` | Working count is 0 |
| `UNDERSTAFFED` | Working count is below required |
| `BACKUP_COVERED` | Required staffing is met and a backup is used |
| `COVERED` | Required staffing is met by primary staff |

### Conflict catalogue

File: `backend/src/engine/validator.js`

| Type | Severity | Meaning |
| --- | --- | --- |
| `UNCOVERED_PROCESS` | HARD | Operating slot has zero coverage |
| `INSUFFICIENT_STAFFING` | HARD | Coverage is below minimum staffing |
| `CROSS_BRAND_GAP` | HARD | One absence opens gaps on two or more owned brands |
| `LEAVE_COVERAGE_VIOLATION` | HARD | Employee is working during approved leave |
| `WEEKLY_OFF_CONFLICT` | HARD | Employee worked 7 days with no weekly off |
| `PUBLIC_HOLIDAY_RULE` | HARD | Employee works a holiday without an always-open assignment |
| `INVALID_ASSIGNMENT` | HARD | Unknown employee, missing backup target, or missing skill |
| `SHIFT_OVERLOAD` | HARD | Employee is responsible for more than 3 brands that day |
| `DOUBLE_BOOKING` | HARD | More than one roster row for the same employee and date |
| `PREFERENCE_OVERRIDDEN` | SOFT | Preferred weekly off was moved |

Each coverage conflict includes up to four ranked backup suggestions.

### Backup ranking

File: `backend/src/engine/recommender.js`

| Tier | Score | Rule |
| --- | --- | --- |
| Configured backup | 120 | Assigned as `BACKUP` for that brand process |
| Same-pod floater | 100 | Floater in the brand's pod, skilled, working |
| Same-pod associate | 80 | Same pod, skilled, working |
| Cross-pod floater | 60 | Floater from another pod, skilled, working |
| Skilled associate | 20 | Other skilled working associate |
| Pod-lead escalation | 40 | Brand pod lead, last resort |

Pod leads are excluded from the associate loop and added only as escalation. People already covering the slot, inactive employees, and unskilled employees are skipped.

### Metrics

`computeMetrics` uses only coverage rows and conflict rows:

- `coveragePercent`
- `requiredSlots` / `filledSlots`
- `hardConflicts` / `softWarnings`
- `uncoveredSlots` / `understaffedSlots`
- pending leaves and roster status

### Revalidation

`revalidateRoster` does not reassign weekly offs. It recomputes coverage and conflicts from the current entries. Preference overrides are not rebuilt during revalidation; they are produced during generation.

## 7. API reference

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

### Health and auth

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| GET | `/api/health` | No | Service check |
| POST | `/api/auth/login` | No | Returns JWT and user |
| GET | `/api/auth/me` | Yes | Current session user |

Login body: `{ "email", "password" }`.

### Dashboard

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/dashboard?month=2026-12` | Live KPIs and daily coverage fill |

### Copilot

| Method | Path | Role | Purpose |
| --- | --- | --- | --- |
| POST | `/api/copilot/chat` | Any signed-in user | Read-only grounded answer for one planning month |

Body: `{ "month": "2026-12", "message": "…", "history": [{ "role": "user" | "assistant", "content": "…" }] }`.

`history` is optional and capped at 12 turns. The reply is `{ month, reply, source, provider, citations, scope }`.

`source` is `ai` when Gemini or OpenRouter answers with tool results, otherwise `deterministic_fallback`. Pod Leads receive answers scoped to their pod. The endpoint does not change roster, leave, or publication state.

Optional server keys: `GEMINI_API_KEY`, then `OPENROUTER_API_KEY`. If both are missing or time out, the deterministic engine answers from the live snapshot.

### Master data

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

### Availability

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

### Rosters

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

### Admin

| Method | Path | Role | Purpose |
| --- | --- | --- | --- |
| GET | `/api/audit` | OPS_MANAGER | Latest 200 audit rows |
| POST | `/api/admin/reset-seed` | OPS_MANAGER | Restore the demo dataset |

## 8. Database

Schema file: `database/prisma/schema.prisma`  
Provider: MySQL  
ORM: Prisma

Prisma schema and migrations live in `database/`. The runnable seed script is `backend/prisma/seed.js`. `database/prisma/seed.js` re-exports that script.

| Model | Table | Purpose |
| --- | --- | --- |
| User | `users` | Login accounts and roles |
| Pod | `pods` | Operational groups and pod leads |
| Process | `processes` | Work queues such as CS or NDR |
| Employee | `employees` | People, weekly offs, floater and lead flags |
| Brand | `brands` | Client accounts owned by a pod |
| BrandProcessRule | `brand_process_rules` | Demand calendar and minimum staffing |
| EmployeeAssignment | `employee_assignments` | Primary or backup coverage |
| EmployeeSkill | `employee_skills` | Process training |
| Availability | `availability` | Optional dated availability notes |
| LeaveRequest | `leave_requests` | Planned leave and comp-off |
| PublicHoliday | `public_holidays` | Holiday calendar |
| Roster | `rosters` | Monthly plan and publication status |
| RosterVersion | `roster_versions` | Generation and approval history |
| RosterEntry | `roster_entries` | One employee status per day |
| RosterConflict | `roster_conflicts` | Hard and soft findings |
| RosterApproval | `roster_approvals` | Review and publication actions |
| AuditLog | `audit_logs` | Security and operations trail |

Relationships:

- A pod has many employees and brands, and one optional lead employee.
- A brand has many process rules and assignments.
- An employee belongs to one pod and can have many skills, assignments, leave requests, and roster entries.
- A roster owns entries, conflicts, approvals, and versions.
- Users can be linked to an employee and pod.

Constraints and indexes:

- Unique employee code, email, brand code, process code, and pod code
- Unique brand-process rule
- Unique employee-brand-process-allocation
- Unique roster entry per roster, employee, and date
- Unique roster month plus version
- Indexes on pod, brand, leave dates, roster dates, conflict severity, and audit time

Enums:

- Roles: `OPS_MANAGER`, `POD_LEAD`
- Employment: `ACTIVE`, `ON_LEAVE`, `INACTIVE`
- Weekly off: `FIXED`, `ROTATIONAL`
- Calendar: `ALWAYS_OPEN`, `DAILY_EXCEPT_HOLIDAY`, `MON_SAT_EXCEPT_HOLIDAY`
- Allocation: `PRIMARY`, `BACKUP`
- Leave: `PLANNED_LEAVE`, `COMP_OFF` with `PENDING`, `APPROVED`, `REJECTED`
- Roster: `DRAFT`, `IN_REVIEW`, `APPROVED`, `PUBLISHED`
- Entry: `WORKING`, `WEEKLY_OFF`, `PUBLIC_HOLIDAY`, `PLANNED_LEAVE`, `COMP_OFF`, `BACKUP_COVERAGE`

```bash
cd backend
npx prisma migrate dev --schema=../database/prisma/schema.prisma
npm run seed
```

`backend/prisma/seed.js` clears operational tables and inserts the demo dataset.

## 9. Frontend

The UI is a Vite React app in `frontend/`. It talks only to the Express API. No business entities are hardcoded as dashboard numbers.

1. `main.jsx` mounts `BrowserRouter` and `AuthProvider`.
2. `App.jsx` protects every route except `/login`.
3. `AppShell.jsx` renders the sidebar and signed-in role. The sidebar stays on screen while the page scrolls, and Close navigation hides it so the page can use the full width.
4. Pages fetch live data through `src/api/client.js`.

| Path | Page | Purpose |
| --- | --- | --- |
| `/login` | `LoginPage` | Authenticate |
| `/` | `DashboardPage` | Live KPIs and coverage chart |
| `/employees` | `EmployeesPage` | Employee table and editor |
| `/brands` | `BrandsPage` | Brand cards, calendars, assignments |
| `/processes` | `ProcessesPage` | Process catalogue |
| `/pods` | `PodsPage` | Pod membership and gap counts |
| `/availability` | `AvailabilityPage` | Leave decisions and holidays |
| `/roster` | `RosterPage` | Generate, compare, coverage pressure chart, five colored views, 1-click backup, CSV and Excel |
| `/conflicts` | `ConflictsPage` | Hard/soft findings and backup assignment |
| `/approvals` | `ApprovalsPage` | Review, publish, history |
| `/audit` | `AuditPage` | Operations Manager audit log |

`components/ui.jsx` provides `PageHeader`, `Button`, `Card`, `StatusPill`, `EmptyState`, `ErrorState`, `LoadingState`, and `Field`.

`components/Logo.jsx` is the ShiftPilot mark. `public/favicon.svg` is the browser icon. `components/CopilotPanel.jsx` is the signed-in read-only chat. It posts to `/api/copilot/chat` and shows whether the answer came from AI or the deterministic engine.

`AuthContext` stores the user in memory and the token in `localStorage` as `shiftpilot_token`. A 401 response clears the token and returns the user to login.

Design system:

- Typeface: Source Sans 3
- Ink navy `#0F2744` for navigation and primary actions
- Tide `#0F6E6B` for coverage actions
- Light canvas `#F4F6F8` with thin borders
- Status colours for covered, warning, and gap states

`frontend/.env` sets `VITE_API_URL=http://localhost:4000`. Vite also proxies `/api` during local development.

## 10. Demo dataset

The seed creates a fictional December 2026 operations company.

- 32 employees
- 4 pods
- 20 brands
- 6 processes
- 42 brand-process rules
- 54 assignments
- 2 public holidays
- 7 leave requests, including one pending request

| Code | Name | Lead |
| --- | --- | --- |
| AURORA | Aurora Care Desk | Meera Kapoor |
| MERIDIAN | Meridian Lifestyle Desk | Rohan Iyer |
| HARBOR | Harbor Home Desk | Fatima Qureshi |
| SUMMIT | Summit Devices Desk | Dev Malhotra |

| Code | Name |
| --- | --- |
| CS | Customer Support |
| ACC | Abandoned Cart Conversion |
| RET | Retention |
| NDR | Non-Delivery Resolution |
| ESC | Escalations |
| QA | Quality Assurance |

Brands: MiraSkin Botanics, LumenCart Home, HaloBite Nutrition, Fernlane Apparel, Copperleaf Tea, Orchid Lane Beauty, Solara Wear, Saffron Loom, Trailmint Outdoors, Kinora Kids, Tidewell Care, Nestora Living, Pebble and Pine, Alder and Oak, Brick and Bloom, Maplebyte Studio, Voltora Audio, Nimbus Devices, Quartz and Co, Northgrain Goods.

Shared brands: Fernlane Apparel, Solara Wear, Alder and Oak, Voltora Audio.

Coverage patterns:

- Dedicated owners such as Kavya Nair on MiraSkin and Pooja Reddy on Trailmint
- Shared queues with two primary associates
- Floaters: Tara Bedi, Harsh Vora, Vihaan Joshi, Navya Suri
- Multi-brand owner: Yash Kulkarni on Copperleaf Tea and Orchid Lane Beauty
- Different weekly-off days and both fixed and rotational rules

Holidays and leave:

- `2026-12-25` Christmas Day
- `2026-12-26` Boxing Day Observance
- Approved leave for Yash Kulkarni, Neil Dsouza, and Ayaan Pillai
- Comp-off for Kavya Nair and Ira Banerjee
- Rejected request for Omar Siddiqui
- Pending `LV-07` for Pooja Reddy on 16–17 December

Password for every demo user: `Pilot@2026`

- `ops@shiftpilot.local`
- `aurora.lead@shiftpilot.local`
- `meridian.lead@shiftpilot.local`
- `harbor.lead@shiftpilot.local`
- `summit.lead@shiftpilot.local`

## 11. Function reference

Route handlers in `backend/src/routes/api.js` are listed in the API reference section.

### `backend/src/engine/calendar.js`

| Function | Purpose |
| --- | --- |
| `weekdayMondayZero(date)` | Converts a UTC date to Monday=0 … Sunday=6 |
| `weekdayName(weekday)` | Returns the weekday label |
| `parseIsoDate(value)` | Parses `YYYY-MM-DD` as a UTC date |
| `formatIsoDate(date)` | Formats a date as `YYYY-MM-DD` |
| `monthDates(month)` | Returns every ISO date in `YYYY-MM` |
| `isOperatingDay(calendarType, isoDate, isHoliday)` | Decides whether a brand process runs that day |
| `requiredStaffing(rule, isoDate, isHoliday)` | Returns required headcount, including weekday overrides |
| `eachDateInclusive(start, end)` | Expands a leave range into dates |

### `backend/src/engine/scheduler.js`

| Function | Purpose |
| --- | --- |
| `indexAssignments(assignments)` | Builds primary and backup maps |
| `demandOnWeekday(...)` | Sums an employee's primary demand for one weekday |
| `peerOffs(...)` | Finds weekly offs already chosen by shared-queue peers |
| `assignWeeklyOffs(snapshot, dates, strategy)` | Chooses weekly offs and preference overrides |
| `leaveMap(leaves)` | Indexes approved leave by employee and date |
| `employeeHasAlwaysOpen(...)` | Checks whether an employee owns an always-open process |
| `buildEntries(...)` | Creates one status row per employee per day |
| `coveringEmployees(...)` | Lists people covering a brand-process-date |
| `coverageStatus(...)` | Maps headcount to coverage status |
| `evaluateCoverage(snapshot, entries, month)` | Builds the full coverage matrix |
| `applyConfiguredBackups(...)` | Fills short slots with configured backups |
| `computeMetrics(...)` | Calculates coverage and conflict totals from real rows |
| `generateRoster(snapshot, month, options)` | Runs the full generation pipeline |
| `revalidateRoster(snapshot, entries, month, rosterStatus)` | Recalculates coverage and conflicts from current entries |

### `backend/src/engine/validator.js`

| Function | Purpose |
| --- | --- |
| `conflict(partial)` | Creates a conflict object with default hard severity |
| `validateRoster(...)` | Runs every hard and soft check |
| `weekdayLabel(isoDate)` | Returns the Monday-zero weekday for a date |

### `backend/src/engine/recommender.js`

| Function | Purpose |
| --- | --- |
| `skillSet(employee)` | Collects process IDs an employee can cover |
| `isAvailable(status)` | Treats working and backup statuses as available |
| `recommendBackups(...)` | Ranks up to four backup candidates |

### `backend/src/services/snapshot.service.js`

| Function | Purpose |
| --- | --- |
| `loadSnapshot()` | Loads employees, brands, rules, assignments, holidays, and leave |
| `serializeEntry(entry)` | Converts a roster entry date to ISO |
| `serializeConflict(conflict)` | Converts a conflict date to ISO |

### `backend/src/services/roster.service.js`

| Function | Purpose |
| --- | --- |
| `latestRoster(month)` | Finds the newest roster version for a month |
| `persistValidation(...)` | Revalidates and replaces conflict rows |
| `getRosterView(month, query)` | Returns filtered entries, coverage, conflicts, and metrics |
| `generateMonth(month, strategy, user)` | Generates, saves, and audits a draft roster |
| `comparePlans(month)` | Runs three strategies without saving |
| `patchEntry(month, payload, user)` | Saves a manual override and revalidates |
| `assignBackup(month, payload, user)` | Marks backup coverage and revalidates |
| `applyLeaveImpact(user)` | Applies approved leave to the current month and revalidates |
| `transitionRoster(month, action, user, comment)` | Moves review and publication state |
| `recommendationsFor(month, query)` | Returns ranked backups for one slot |

### `backend/src/services/dashboard.service.js`

| Function | Purpose |
| --- | --- |
| `getDashboard(month)` | Builds KPI totals and daily coverage fill from live data |

### `backend/src/services/copilot.service.js`

| Function | Purpose |
| --- | --- |
| `extractDates(message, month)` | Finds ISO, Christmas, and day-month dates in a question |
| `matchEmployee` / `matchBrand` / `matchPod` | Resolves a name or code inside the visible scope |
| `createCopilotContext(...)` | Builds a read-only Copilot context and applies Pod Lead scope |
| `buildLiveContext(month, user)` | Loads the current snapshot and latest roster for chat |
| `executeTool(name, args, context)` | Runs one read-only Copilot lookup |
| `deterministicReply(message, context)` | Answers from snapshot rules when no AI provider responds |
| `answerCopilotChat(...)` | Tries Gemini, then OpenRouter, then the deterministic reply |

### `backend/src/services/audit.service.js`

| Function | Purpose |
| --- | --- |
| `writeAudit(...)` | Inserts an audit log row |

### `backend/src/db/prisma.js`

| Function | Purpose |
| --- | --- |
| `toIsoDate(value)` | Normalizes a database date to `YYYY-MM-DD` |
| `fromIsoDate(value)` | Converts an ISO date to a UTC Date for Prisma |

### `backend/src/utils/http.js`

| Function | Purpose |
| --- | --- |
| `AppError` | HTTP error with status and details |
| `ok(res, data, status)` | Sends a success envelope |
| `fail(res, status, message, details)` | Sends an error envelope |
| `asyncHandler(fn)` | Forwards rejected promises to the error middleware |

### Middleware

| Function | File | Purpose |
| --- | --- | --- |
| `requireAuth` | `auth.js` | Verifies JWT and loads the user |
| `requireRole(...roles)` | `auth.js` | Restricts a route to listed roles |
| `validate(schema, source)` | `validate.js` | Validates request body with Zod |
| `notFound` | `error.js` | Returns 404 for unknown routes |
| `errorHandler` | `error.js` | Converts errors into the API envelope |

### `backend/src/app.js` and `index.js`

| Function | Purpose |
| --- | --- |
| `createApp()` | Builds the Express app, CORS, health route, API router, and error handlers |

`index.js` starts the HTTP server on `PORT`.

### `backend/prisma/seed.js`

| Function | Purpose |
| --- | --- |
| `dateOnly(value)` | Converts `YYYY-MM-DD` to a UTC date |
| `resetDatabase()` | Deletes demo tables in foreign-key order |
| `main()` | Inserts processes, pods, employees, brands, rules, skills, assignments, holidays, leave, and users |

### Frontend functions

| Function | File | Purpose |
| --- | --- | --- |
| `apiError(error)` | `frontend/src/api/client.js` | Extracts a readable API error |
| `AuthProvider` | `frontend/src/context/AuthContext.jsx` | Holds session state, login, and logout |
| `useAuth()` | `frontend/src/context/AuthContext.jsx` | Reads auth context |
| `Protected` | `frontend/src/App.jsx` | Redirects unsigned users to login |
| `App` | `frontend/src/App.jsx` | Declares application routes |
| `Logo` | `frontend/src/components/Logo.jsx` | Renders the ShiftPilot mark |
| `AppShell` | `frontend/src/components/AppShell.jsx` | Sidebar, header, page outlet, and Copilot panel |
| `CopilotPanel` | `frontend/src/components/CopilotPanel.jsx` | Read-only chat, starter prompts, and entity tags |
| `PageHeader` | `frontend/src/components/ui.jsx` | Page title and actions |
| `Button` | `frontend/src/components/ui.jsx` | Shared button styles |
| `Card` | `frontend/src/components/ui.jsx` | Shared panel |
| `StatusPill` | `frontend/src/components/ui.jsx` | Status badge |
| `EmptyState` | `frontend/src/components/ui.jsx` | Empty result panel |
| `ErrorState` | `frontend/src/components/ui.jsx` | Error panel |
| `LoadingState` | `frontend/src/components/ui.jsx` | Loading message |
| `Field` | `frontend/src/components/ui.jsx` | Labelled form field |

| Page | Functions | Purpose |
| --- | --- | --- |
| `LoginPage` | form submit handler | Calls `login` and navigates to the dashboard |
| `DashboardPage` | `useEffect` loader | Loads `/dashboard` and draws the coverage chart |
| `EmployeesPage` | `load`, `openForm`, save handler | Lists and edits employees |
| `BrandsPage` | `load`, save handler | Lists brands and creates a brand plus first rule |
| `ProcessesPage` | `load`, save handler | Lists and creates processes |
| `PodsPage` | `useEffect` loader | Loads pods and current roster gaps |
| `AvailabilityPage` | `load`, `decide` | Approves or rejects leave |
| `RosterPage` | `load`, `generate`, override submit, CSV export | Monthly planning workspace |
| `ConflictsPage` | `load`, assign handler | Shows conflicts and assigns backups |
| `ApprovalsPage` | `load`, `transition` | Review and publication actions |
| `AuditPage` | `useEffect` loader | Loads audit rows |

## 12. Tests

| File | What it proves |
| --- | --- |
| `backend/tests/engine.test.js` | Weekday convention, calendars, backup fill, and metric honesty |
| `backend/tests/leave-impact.test.js` | Approving leave after generation creates hard uncovered conflicts and backup suggestions |
| `backend/tests/copilot.test.js` | Copilot date parsing, grounded fallback answers, and Pod Lead scope |
