# User guide

ShiftPilot is used by an Operations Manager and four Pod Leads. All screens except login require a valid session.

## Sign in

1. Open `http://localhost:5173/login`.
2. Enter a seeded account and password `Pilot@2026`.
3. The browser stores a JWT and opens the dashboard.

Operations Managers can change master data, generate rosters, approve publication, and view the audit log. Pod Leads can review leave, override roster cells, assign backups, and record pod review.

## Dashboard

The dashboard shows live counts from MySQL and the latest roster:

- total and active employees
- brands, pods, and processes
- monthly coverage percentage
- hard conflicts and soft warnings
- pending leave requests
- roster publication status

If no roster exists, coverage stays empty until a manager generates one.

## Master data

- **Employees**: create or edit people, pod, weekly-off preference, skills, floater flag, and employment status. Delete marks the employee inactive.
- **Brands**: each brand belongs to a pod and has one or more process calendars with minimum staffing.
- **Processes**: CS, ACC, Retention, NDR, Escalations, and custom queues such as QA.
- **Pods**: shows lead, members, brands, and open coverage gaps from the current roster.

## Availability and leave

The Availability screen lists leave and comp-off requests plus public holidays.

Approving a pending request after roster generation immediately updates the employee's roster status for those dates and revalidates coverage. Rejecting a request leaves the roster unchanged.

## Monthly roster

1. Open **Roster**.
2. Click **Generate Roster**, or compare Balanced, Coverage First, and Preference First.
3. Review Coverage pressure, including the desk gap-share chart, and the daily coverage health chart.
4. Switch among Company-wide Matrix, Pod-wise, Brand-wise, Process-wise, and Employee-wise views. Pod-wise shows the pod lead, team, employee matrix, and that pod's brand and process coverage. Process-wise is one Brand · Process matrix.
5. Click a bar on Daily coverage health to list that day's open slots, then open 1-click backup from a gap.
6. Click a person-day cell to override status. The API revalidates the month immediately.
7. Click a GAP or SHORT coverage cell to assign a ranked backup.
8. Export the month as CSV or Excel. Reset Demo restores the seed dataset.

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

## Conflicts

Each conflict has a severity, type, date, and plain-English reason. Hard conflicts block publication. Soft warnings record a preferred weekly off that was moved.

Click **Resolve** to see ranked backups, then **Assign** to place one person on backup coverage. The roster revalidates after assignment.

## Approvals

The roster moves through:

1. `DRAFT`
2. `IN_REVIEW`
3. `APPROVED`
4. `PUBLISHED`

Pod review can be recorded by a Pod Lead or Operations Manager. Only an Operations Manager can approve, publish, or reopen. Publish fails if any hard conflict is still open.

## Copilot

The Copilot button stays on every signed-in screen. It answers questions about the live December roster: coverage gaps, employee assignments, leave impact, pod pressure, and publication blockers.

- Type `@` to tag an employee and `/` to tag a brand.
- Answers cite the records they used. Links open the related screen.
- Copilot does not generate, approve, assign, or publish. Those actions stay on their own pages.
- If no AI key is configured, the same chat still answers from the deterministic roster snapshot. The badge reads `Deterministic` instead of `AI`.
- A Pod Lead sees only that pod's people, brands, and gaps.

## Audit log

Operations Managers can inspect login, generation, leave, override, backup, and publication events.

## Live leave-impact demo

1. Sign in as `ops@shiftpilot.local`.
2. Generate the December 2026 roster.
3. Open Availability and approve `LV-07` for Pooja Reddy.
4. Trailmint Outdoors loses coverage on 16–17 December.
5. Open Conflicts, assign a recommended backup, and confirm the gap is recalculated.
