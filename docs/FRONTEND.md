# Frontend

The UI is a Vite React app in `frontend/`. It talks only to the Express API. No business entities are hardcoded as dashboard numbers.

## Boot

1. `main.jsx` mounts `BrowserRouter` and `AuthProvider`.
2. `App.jsx` protects every route except `/login`.
3. `AppShell.jsx` renders the sidebar and signed-in role. The sidebar stays on screen while the page scrolls, and Close navigation hides it so the page can use the full width.
4. Pages fetch live data through `src/api/client.js`.

## Routes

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

## Shared UI

`components/ui.jsx` provides `PageHeader`, `Button`, `Card`, `StatusPill`, `EmptyState`, `ErrorState`, `LoadingState`, and `Field`.

`components/Logo.jsx` is the ShiftPilot mark. `public/favicon.svg` is the browser icon. `components/CopilotPanel.jsx` is the signed-in read-only chat. It posts to `/api/copilot/chat` and shows whether the answer came from AI or the deterministic engine.

## Client session

`AuthContext` stores the user in memory and the token in `localStorage` as `shiftpilot_token`. A 401 response clears the token and returns the user to login.

## Design system

- Typeface: Source Sans 3
- Ink navy `#0F2744` for navigation and primary actions
- Tide `#0F6E6B` for coverage actions
- Light canvas `#F4F6F8` with thin borders
- Status colours for covered, warning, and gap states

## Environment

`frontend/.env` sets `VITE_API_URL=http://localhost:4000`. Vite also proxies `/api` during local development.
