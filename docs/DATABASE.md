# Database

Schema file: `database/prisma/schema.prisma`  
Provider: MySQL  
ORM: Prisma

## Models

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

## Relationships

- A pod has many employees and brands, and one optional lead employee.
- A brand has many process rules and assignments.
- An employee belongs to one pod and can have many skills, assignments, leave requests, and roster entries.
- A roster owns entries, conflicts, approvals, and versions.
- Users can be linked to an employee and pod.

## Constraints and indexes

- Unique employee code, email, brand code, process code, and pod code
- Unique brand-process rule
- Unique employee-brand-process-allocation
- Unique roster entry per roster, employee, and date
- Unique roster month plus version
- Indexes on pod, brand, leave dates, roster dates, conflict severity, and audit time

## Enums

- Roles: `OPS_MANAGER`, `POD_LEAD`
- Employment: `ACTIVE`, `ON_LEAVE`, `INACTIVE`
- Weekly off: `FIXED`, `ROTATIONAL`
- Calendar: `ALWAYS_OPEN`, `DAILY_EXCEPT_HOLIDAY`, `MON_SAT_EXCEPT_HOLIDAY`
- Allocation: `PRIMARY`, `BACKUP`
- Leave: `PLANNED_LEAVE`, `COMP_OFF` with `PENDING`, `APPROVED`, `REJECTED`
- Roster: `DRAFT`, `IN_REVIEW`, `APPROVED`, `PUBLISHED`
- Entry: `WORKING`, `WEEKLY_OFF`, `PUBLIC_HOLIDAY`, `PLANNED_LEAVE`, `COMP_OFF`, `BACKUP_COVERAGE`

## Migrations and seed

```bash
cd backend
npx prisma migrate dev --schema=../database/prisma/schema.prisma
npm run seed
```

`backend/prisma/seed.js` clears operational tables and inserts the demo dataset. `database/prisma/seed.js` re-exports that script.
