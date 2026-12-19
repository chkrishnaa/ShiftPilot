# Architecture

ShiftPilot is three applications that share one MySQL database.

```text
React UI  --Axios/JWT-->  Express API  --Prisma-->  MySQL
                              |
                              +--> pure scheduling engine
```

## Layers

| Layer | Location | Responsibility |
| --- | --- | --- |
| UI | `frontend/src` | Screens, forms, roster grid, conflict actions |
| HTTP | `backend/src/routes/api.js` | Auth, validation, role checks, JSON responses |
| Services | `backend/src/services` | Snapshot loading, roster persistence, dashboard totals, read-only Copilot answers |
| Engine | `backend/src/engine` | Deterministic scheduling with no Express imports |
| Data | `database/prisma/schema.prisma` | Relational models, enums, indexes |

## Request flow

1. The login page posts email and password.
2. The API verifies the bcrypt hash and returns a JWT.
3. Axios attaches `Authorization: Bearer <token>` to later calls.
4. `requireAuth` loads the user. `requireRole` blocks actions the role cannot perform.
5. Route handlers call services and return `{ success: true, data }`.
6. Errors return `{ success: false, error: { message, details } }`.

## Why the engine is separate

`calendar.js`, `scheduler.js`, `validator.js`, and `recommender.js` accept plain objects and a `YYYY-MM` month. They do not read HTTP requests or write SQL. Tests can run the engine in milliseconds.

## Persistence rules

- One latest roster version is used for a month.
- Regenerating a published roster is rejected until it is reopened.
- Manual overrides are preserved during leave impact unless the manager changes them.
- Conflict rows are replaced on every revalidation so the UI always shows the current state.

## Security

- Passwords are stored as bcrypt hashes.
- JWT secret and database URL stay in environment files.
- The frontend never receives database credentials or AI provider keys.
- Copilot keys stay on the API. Chat requests require a JWT.
- Audit rows record actor, action, entity, and payload.
