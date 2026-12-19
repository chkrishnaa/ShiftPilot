# Scheduling engine

The engine lives in `backend/src/engine`. It is deterministic: the same snapshot and month always produce the same roster.

Weekday convention used everywhere: `0=Monday` … `6=Sunday`.

## Calendar rules

File: `backend/src/engine/calendar.js`

| Calendar | Operates when |
| --- | --- |
| `ALWAYS_OPEN` | Every day, including Sundays and public holidays |
| `DAILY_EXCEPT_HOLIDAY` | Every day except public holidays |
| `MON_SAT_EXCEPT_HOLIDAY` | Monday to Saturday, excluding public holidays |

If a process is closed, required staffing is `0` and the slot status is `NOT_OPERATING`.

If a weekday override exists, that number replaces base `minStaffing`.

## Weekly-off assignment

File: `backend/src/engine/scheduler.js`

1. `PREFERENCE_FIRST` keeps `preferredWeeklyOff`.
2. Other strategies start from preference or default off.
3. Shared queues look at peer offs.
4. The chosen weekday is scored by peer collision, demand, preference, then weekday number.
5. Every matching date in the month becomes a weekly-off candidate.

Employees with an `ALWAYS_OPEN` primary assignment still receive a weekly off. The resulting gap is either filled by a backup or recorded as a hard conflict.

## Daily status priority

For each employee and date:

1. Approved leave or comp-off
2. Public holiday, unless the employee owns an always-open process
3. Weekly off
4. Working

A manual override replaces that status and is preserved later.

## Coverage counting

A person covers a brand-process-date when:

- they have a `PRIMARY` assignment and status `WORKING`, or
- they have status `BACKUP_COVERAGE` and are assigned to that brand and process

Configured backups are applied only when the slot is short and the backup is still `WORKING` with no manual override. A backup can cover only one brand-process on a given day.

Coverage status:

| Status | Rule |
| --- | --- |
| `NOT_OPERATING` | Required staffing is 0 |
| `UNCOVERED` | Working count is 0 |
| `UNDERSTAFFED` | Working count is below required |
| `BACKUP_COVERED` | Required staffing is met and a backup is used |
| `COVERED` | Required staffing is met by primary staff |

## Conflict catalogue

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

## Backup ranking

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

## Metrics

`computeMetrics` uses only coverage rows and conflict rows:

- `coveragePercent`
- `requiredSlots` / `filledSlots`
- `hardConflicts` / `softWarnings`
- `uncoveredSlots` / `understaffedSlots`
- pending leaves and roster status

## Revalidation

`revalidateRoster` does not reassign weekly offs. It recomputes coverage and conflicts from the current entries. Preference overrides are not rebuilt during revalidation; they are produced during generation.
