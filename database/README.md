# ShiftPilot database

Prisma schema and migrations live in this folder. The runnable seed script is `backend/prisma/seed.js`.

```bash
cd backend
npx prisma migrate dev --schema=../database/prisma/schema.prisma
npm run seed
```

The seed loads the December 2026 ShiftPilot demo dataset into MySQL. See `docs/DATABASE.md` and `docs/DEMO_DATASET.md`.
