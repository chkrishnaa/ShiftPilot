# Function reference

Every application function is listed with its file and purpose. Route handlers in `backend/src/routes/api.js` are documented in `API.md`.

## Backend engine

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

## Backend services and middleware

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

### `backend/src/middleware`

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

## Seed

### `backend/prisma/seed.js`

| Function | Purpose |
| --- | --- |
| `dateOnly(value)` | Converts `YYYY-MM-DD` to a UTC date |
| `resetDatabase()` | Deletes demo tables in foreign-key order |
| `main()` | Inserts processes, pods, employees, brands, rules, skills, assignments, holidays, leave, and users |

## Frontend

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

### Page functions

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

## Tests

| File | What it proves |
| --- | --- |
| `backend/tests/engine.test.js` | Weekday convention, calendars, backup fill, and metric honesty |
| `backend/tests/leave-impact.test.js` | Approving leave after generation creates hard uncovered conflicts and backup suggestions |
| `backend/tests/copilot.test.js` | Copilot date parsing, grounded fallback answers, and Pod Lead scope |
