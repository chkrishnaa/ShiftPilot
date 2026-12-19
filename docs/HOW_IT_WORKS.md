# How ShiftPilot works

ShiftPilot answers one operational question: on each day of the month, does every operating brand process have enough trained people?

## Two calendars

**Demand** lives on `BrandProcessRule`. Each brand-process pair has:

- a calendar: always open, daily except holiday, or Monday–Saturday except holiday
- a base minimum staffing number
- optional weekday overrides, where `0` is Monday and `6` is Sunday

**Supply** lives on employees, assignments, leave, holidays, and weekly-off rules. An employee can own more than one brand. If that person is off, every brand they own can open a gap on the same day.

## Generation sequence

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

## Planning strategies

| Strategy | Behaviour |
| --- | --- |
| `PREFERENCE_FIRST` | Keep every preferred weekly off |
| `BALANCED` | Start from preference, move rotational peers when offs collide |
| `COVERAGE_FIRST` | Prefer the employee's default off, then pick the lowest-demand weekday |

If the assigned off differs from the preferred off, the engine emits a soft `PREFERENCE_OVERRIDDEN` warning.

## After generation

Manual edits, backup assignment, and leave approval do not rebuild the whole month from scratch. They update the affected roster rows, then run coverage and validation again.

Leave approval:

1. Marks the request `APPROVED`.
2. Sets the employee's non-overridden roster days in that range to leave or comp-off.
3. Recalculates coverage for the month.
4. Returns affected brands, processes, conflicts, and metrics.

## Publication rule

A roster can be published only when unresolved hard conflicts equal zero. Soft warnings do not block publication.

## Copilot

Copilot is a read-only layer on top of the same snapshot and latest roster. It looks up coverage, leave, and conflicts, then explains them. When `GEMINI_API_KEY` or `OPENROUTER_API_KEY` is set, the model must call those lookups before answering. Otherwise a deterministic reply uses the same lookups. Chat never writes roster rows.

## What stays with a person

The engine automates generation, configured backup fill, conflict detection, and ranking. Managers still decide leave, cell overrides, which backup to use, and when to publish.
