import test from "node:test";
import assert from "node:assert/strict";
import {
  createCopilotContext,
  deterministicReply,
  executeTool,
  extractDates,
} from "../src/services/copilot.service.js";

const snapshot = {
  pods: [
    { id: "pod_meridian", code: "MERIDIAN", name: "Meridian Lifestyle Desk" },
    { id: "pod_aurora", code: "AURORA", name: "Aurora Care Desk" },
  ],
  employees: [
    { id: "emp_14", code: "SP-E14", name: "Pooja Reddy", podId: "pod_meridian", roleTitle: "Brand Specialist", isPodLead: false, isFloater: false, skills: [{ processId: "proc_cs" }] },
    { id: "emp_05", code: "SP-E05", name: "Kavya Nair", podId: "pod_aurora", roleTitle: "Brand Specialist", isPodLead: false, isFloater: false, skills: [{ processId: "proc_cs" }] },
  ],
  brands: [
    { id: "brd_09", code: "TRAIL", name: "Trailmint Outdoors", podId: "pod_meridian" },
    { id: "brd_01", code: "MIRASKIN", name: "MiraSkin Botanics", podId: "pod_aurora" },
  ],
  processes: [{ id: "proc_cs", code: "CS", name: "Customer Support" }],
  rules: [
    { brandId: "brd_09", processId: "proc_cs", calendarType: "ALWAYS_OPEN", minStaffing: 1 },
    { brandId: "brd_01", processId: "proc_cs", calendarType: "ALWAYS_OPEN", minStaffing: 1 },
  ],
  assignments: [
    { employeeId: "emp_14", brandId: "brd_09", processId: "proc_cs", allocationType: "PRIMARY" },
    { employeeId: "emp_05", brandId: "brd_01", processId: "proc_cs", allocationType: "PRIMARY" },
  ],
  holidays: [{ date: "2026-12-25", name: "Christmas Day" }],
  leaves: [
    { id: "lv7", code: "LV-07", employeeId: "emp_14", startDate: "2026-12-16", endDate: "2026-12-17", type: "PLANNED_LEAVE", status: "PENDING", reason: "Planned personal leave" },
  ],
};

const view = {
  roster: { id: "rost_1", month: "2026-12", version: 1, status: "DRAFT" },
  entries: [],
  allEntries: [
    { employeeId: "emp_14", date: "2026-12-16", status: "WORKING", assignedBrandId: "brd_09" },
    { employeeId: "emp_05", date: "2026-12-16", status: "WORKING", assignedBrandId: "brd_01" },
  ],
  coverage: [
    { date: "2026-12-25", brandId: "brd_09", processId: "proc_cs", isOperating: true, requiredStaffing: 1, workingCount: 0, status: "UNCOVERED" },
    { date: "2026-12-25", brandId: "brd_01", processId: "proc_cs", isOperating: true, requiredStaffing: 1, workingCount: 1, status: "COVERED" },
  ],
  conflicts: [
    {
      date: "2026-12-25",
      severity: "HARD",
      conflictType: "UNCOVERED_PROCESS",
      brandId: "brd_09",
      processId: "proc_cs",
      message: "Trailmint Outdoors has no coverage for Customer Support on 2026-12-25.",
      suggestedResolutions: [{ employeeId: "emp_17", employeeCode: "SP-E17", name: "Harsh Vora", score: 100 }],
      resolved: false,
    },
  ],
  metrics: { coveragePercent: 83.4, hardConflicts: 1, softWarnings: 2 },
};

function managerContext() {
  return createCopilotContext({
    month: "2026-12",
    snapshot,
    view,
    user: { id: "u1", role: "OPS_MANAGER", name: "Asha Menon" },
  });
}

test("extractDates understands Christmas and day-month phrases", () => {
  assert.deepEqual(extractDates("Which brands have gaps on 25 Dec Christmas?", "2026-12"), ["2026-12-25"]);
});

test("deterministic Copilot answers stay grounded in the snapshot", () => {
  const christmas = deterministicReply("Which brands have gaps on 25 Dec Christmas?", managerContext());
  assert.match(christmas.reply, /Trailmint Outdoors/);
  assert.match(christmas.reply, /Harsh Vora/);

  const leave = deterministicReply("What happens if LV-07 for Pooja Reddy is approved?", managerContext());
  assert.match(leave.reply, /LV-07/);
  assert.match(leave.reply, /Trailmint Outdoors/);
  assert.match(leave.reply, /Availability/);

  const publish = deterministicReply("Why can this roster not be published?", managerContext());
  assert.match(publish.reply, /Publication stays blocked/);

  const employee = deterministicReply("Where is Pooja Reddy assigned?", managerContext());
  assert.match(employee.reply, /SP-E14/);
  assert.match(employee.reply, /Trailmint Outdoors/);
});

test("pod lead scope hides other pods from Copilot tools", () => {
  const context = createCopilotContext({
    month: "2026-12",
    snapshot,
    view,
    user: { id: "u2", role: "POD_LEAD", podId: "pod_meridian", name: "Rohan Iyer" },
  });
  const hidden = executeTool("get_employee", { employee_query: "Kavya Nair" }, context);
  assert.match(hidden.error, /No employee matched/);
  const visible = executeTool("get_brand", { brand_query: "Trailmint" }, context);
  assert.equal(visible.name, "Trailmint Outdoors");
  const gaps = executeTool("get_gaps_on_date", { date: "2026-12-25" }, context);
  assert.equal(gaps.gapCount, 1);
  assert.equal(gaps.gaps[0].brand, "Trailmint Outdoors");
});
