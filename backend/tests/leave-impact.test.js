import test from "node:test";
import assert from "node:assert/strict";
import { generateRoster, revalidateRoster } from "../src/engine/scheduler.js";

test("approving leave after generation creates hard coverage gaps", () => {
  const snapshot = {
    employees: [
      { id: "e1", code: "E1", name: "Pooja Reddy", podId: "p1", isPodLead: false, isFloater: false, employmentStatus: "ACTIVE", defaultWeeklyOff: 2, preferredWeeklyOff: 2, weeklyOffRule: "FIXED", skills: [{ processId: "cs" }] },
      { id: "e2", code: "E2", name: "Harsh Vora", podId: "p1", isPodLead: false, isFloater: true, employmentStatus: "ACTIVE", defaultWeeklyOff: 6, preferredWeeklyOff: 6, weeklyOffRule: "FIXED", skills: [{ processId: "cs" }] },
    ],
    brands: [{ id: "b1", name: "Trailmint Outdoors", podId: "p1" }],
    processes: [{ id: "cs", code: "CS", name: "Customer Support" }],
    rules: [{ brandId: "b1", processId: "cs", calendarType: "ALWAYS_OPEN", minStaffing: 1, dayMinStaffingOverrides: {} }],
    assignments: [{ employeeId: "e1", brandId: "b1", processId: "cs", allocationType: "PRIMARY" }],
    holidays: [],
    leaves: [],
  };

  const generated = generateRoster(snapshot, "2026-12", { strategy: "PREFERENCE_FIRST" });
  const before = generated.conflicts.filter((row) => row.date === "2026-12-16" && row.severity === "HARD").length;

  const entries = generated.entries.map((entry) =>
    entry.employeeId === "e1" && (entry.date === "2026-12-16" || entry.date === "2026-12-17")
      ? { ...entry, status: "PLANNED_LEAVE" }
      : entry,
  );
  snapshot.leaves = [{ employeeId: "e1", startDate: "2026-12-16", endDate: "2026-12-17", type: "PLANNED_LEAVE", status: "APPROVED" }];
  const after = revalidateRoster(snapshot, entries, "2026-12", "DRAFT");
  const afterHard = after.conflicts.filter((row) => ["2026-12-16", "2026-12-17"].includes(row.date) && row.conflictType === "UNCOVERED_PROCESS");
  assert.ok(afterHard.length >= 2);
  assert.ok(after.metrics.hardConflicts >= before);
  assert.ok(afterHard[0].suggestedResolutions.length >= 1);
});
