# ShiftPilot

Workforce Scheduling & Operations Intelligence Platform

ShiftPilot plans monthly coverage for multi-brand operations teams. It separates client demand calendars from employee availability, generates a deterministic roster, and keeps every staffing gap visible until a manager resolves it.

## What the product does

- Signs in Operations Managers and Pod Leads with JWT authentication
- Manages employees, pods, brands, processes, skills, and assignments
- Tracks weekly offs, planned leave, comp-offs, and public holidays
- Generates a monthly roster with three planning strategies
- Shows company, pod, brand, process, and employee views
- Detects hard conflicts and soft preference warnings
- Recalculates coverage when leave is approved after generation
- Recommends backup employees and records every important change
- Blocks publication while unresolved hard conflicts remain

## Technology

| Layer | Stack |
| --- | --- |
| Frontend | React, Vite, JavaScript, Tailwind CSS, React Router, Lucide, Recharts, React Hook Form, Axios |
| Backend | Node.js, Express, JWT, bcrypt, Zod |
| Database | MySQL, Prisma ORM, migrations, seed scripts |

## Repository layout

```text
frontend/     React application
backend/      Express API, scheduling engine, tests, seed runner
database/     Prisma schema and migrations
DOCUMENTATION.md   Complete project documentation in one file
```

## Quick start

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

Open `http://localhost:5173`.

## Demo login

| Role | Email | Password |
| --- | --- | --- |
| Operations Manager | `ops@shiftpilot.local` | `Pilot@2026` |
| Aurora Pod Lead | `aurora.lead@shiftpilot.local` | `Pilot@2026` |
| Meridian Pod Lead | `meridian.lead@shiftpilot.local` | `Pilot@2026` |
| Harbor Pod Lead | `harbor.lead@shiftpilot.local` | `Pilot@2026` |
| Summit Pod Lead | `summit.lead@shiftpilot.local` | `Pilot@2026` |

## Documentation

The complete project documentation is in [DOCUMENTATION.md](DOCUMENTATION.md). That one file covers setup, the user guide, architecture, scheduling engine, API, database, frontend, demo dataset, functions, and tests.

## Environment variables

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

## Deployment

- Frontend: serve the Vite build and set `VITE_API_URL` to the API origin
- Backend: run Node with `DATABASE_URL`, `JWT_SECRET`, and `CORS_ORIGINS`
- Database: apply migrations with `npx prisma migrate deploy`, then seed if needed
