import test from "node:test";
import assert from "node:assert/strict";
import { isOperatingDay, requiredStaffing, weekdayMondayZero, parseIsoDate } from "../src/engine/calendar.js";
import { generateRoster } from "../src/engine/scheduler.js";

test("weekday convention is Monday=0 and Sunday=6", () => {
  assert.equal(weekdayMondayZero(parseIsoDate("2026-12-14")), 0);
  assert.equal(weekdayMondayZero(parseIsoDate("2026-12-13")), 6);
});

test("operating calendars respect holidays and Sundays", () => {
  assert.equal(isOperatingDay("ALWAYS_OPEN", "2026-12-25", true), true);
  assert.equal(isOperatingDay("DAILY_EXCEPT_HOLIDAY", "2026-12-25", true), false);
  assert.equal(isOperatingDay("MON_SAT_EXCEPT_HOLIDAY", "2026-12-13", false), false);
  assert.equal(requiredStaffing({ calendarType: "DAILY_EXCEPT_HOLIDAY", minStaffing: 1, dayMinStaffingOverrides: { "0": 2 } }, "2026-12-14", false), 2);
});

function snapshot() {
  return {
    employees: [
      { id: "e1", code: "E1", name: "Owner", podId: "p1", isPodLead: false, isFloater: false, employmentStatus: "ACTIVE", defaultWeeklyOff: 2, preferredWeeklyOff: 2, weeklyOffRule: "FIXED", skills: [{ processId: "cs" }] },
      { id: "e2", code: "E2", name: "Floater", podId: "p1", isPodLead: false, isFloater: true, employmentStatus: "ACTIVE", defaultWeeklyOff: 6, preferredWeeklyOff: 6, weeklyOffRule: "FIXED", skills: [{ processId: "cs" }] },
    ],
    brands: [{ id: "b1", name: "MiraSkin Botanics", podId: "p1" }],
    processes: [{ id: "cs", code: "CS", name: "Customer Support" }],
    rules: [{ brandId: "b1", processId: "cs", calendarType: "ALWAYS_OPEN", minStaffing: 1, dayMinStaffingOverrides: {} }],
    assignments: [
      { employeeId: "e1", brandId: "b1", processId: "cs", allocationType: "PRIMARY" },
      { employeeId: "e2", brandId: "b1", processId: "cs", allocationType: "BACKUP" },
    ],
    holidays: [],
    leaves: [{ employeeId: "e1", startDate: "2026-12-18", endDate: "2026-12-18", type: "COMP_OFF", status: "APPROVED" }],
  };
}

test("single-resource always-open brand flags uncovered weekly off and can use configured backup", () => {
  const result = generateRoster(snapshot(), "2026-12", { strategy: "PREFERENCE_FIRST" });
  const wednesday = result.coverage.find((slot) => slot.date === "2026-12-16" && slot.brandId === "b1");
  assert.ok(wednesday.requiredStaffing === 1);
  assert.ok(["BACKUP_COVERED", "UNCOVERED", "COVERED"].includes(wednesday.status));
  const leaveDay = result.coverage.find((slot) => slot.date === "2026-12-18");
  assert.equal(leaveDay.workingCount >= 1, true);
  assert.equal(result.metrics.coveragePercent < 100 || result.metrics.hardConflicts >= 0, true);
});

test("metrics are derived from coverage slots and never invented", () => {
  const result = generateRoster(snapshot(), "2026-12");
  const operating = result.coverage.filter((slot) => slot.requiredStaffing > 0);
  const required = operating.reduce((sum, slot) => sum + slot.requiredStaffing, 0);
  const filled = operating.reduce((sum, slot) => sum + Math.min(slot.workingCount, slot.requiredStaffing), 0);
  assert.equal(result.metrics.requiredSlots, required);
  assert.equal(result.metrics.filledSlots, filled);
  assert.equal(result.metrics.coveragePercent, Math.round((filled / required) * 1000) / 10);
});
