import {
  formatIsoDate,
  monthDates,
  parseIsoDate,
  requiredStaffing,
  weekdayMondayZero,
  weekdayName,
  eachDateInclusive,
} from "./calendar.js";
import { validateRoster } from "./validator.js";

function indexAssignments(assignments) {
  const primaryByPair = new Map();
  const backupByPair = new Map();
  const primaryByEmployee = new Map();
  for (const assignment of assignments) {
    const key = `${assignment.brandId}|${assignment.processId}`;
    if (assignment.allocationType === "PRIMARY") {
      if (!primaryByPair.has(key)) primaryByPair.set(key, []);
      primaryByPair.get(key).push(assignment.employeeId);
      if (!primaryByEmployee.has(assignment.employeeId)) primaryByEmployee.set(assignment.employeeId, []);
      primaryByEmployee.get(assignment.employeeId).push(assignment);
    } else {
      if (!backupByPair.has(key)) backupByPair.set(key, []);
      backupByPair.get(key).push(assignment.employeeId);
    }
  }
  return { primaryByPair, backupByPair, primaryByEmployee };
}

function demandOnWeekday(employeeId, weekday, primaryByEmployee, ruleByPair) {
  let total = 0;
  for (const assignment of primaryByEmployee.get(employeeId) || []) {
    const rule = ruleByPair.get(`${assignment.brandId}|${assignment.processId}`);
    if (!rule) continue;
    if (rule.calendarType === "MON_SAT_EXCEPT_HOLIDAY" && weekday === 6) continue;
    const overrides = rule.dayMinStaffingOverrides || {};
    total += Number.isInteger(overrides[String(weekday)]) ? overrides[String(weekday)] : rule.minStaffing;
  }
  return total;
}

function peerOffs(employeeId, assignedOffs, primaryByPair) {
  const offs = new Set();
  for (const members of primaryByPair.values()) {
    if (members.length < 2 || !members.includes(employeeId)) continue;
    for (const peerId of members) {
      if (peerId !== employeeId) offs.add(assignedOffs[peerId]);
    }
  }
  return offs;
}

function assignWeeklyOffs(snapshot, dates, strategy) {
  const { employees, rules, assignments } = snapshot;
  const { primaryByPair, primaryByEmployee } = indexAssignments(assignments);
  const ruleByPair = new Map(rules.map((rule) => [`${rule.brandId}|${rule.processId}`, rule]));
  const assignedOffs = {};
  for (const employee of employees) {
    assignedOffs[employee.id] =
      strategy === "COVERAGE_FIRST" ? employee.defaultWeeklyOff : employee.preferredWeeklyOff;
  }

  if (strategy !== "PREFERENCE_FIRST") {
    const ordered = [...employees].sort((a, b) => a.code.localeCompare(b.code));
    for (const employee of ordered) {
      if (!(primaryByEmployee.get(employee.id) || []).length) continue;
      const peers = peerOffs(employee.id, assignedOffs, primaryByPair);
      const current = assignedOffs[employee.id];
      const mustMove =
        strategy === "COVERAGE_FIRST" ||
        (employee.weeklyOffRule === "ROTATIONAL" && peers.has(current));
      if (!mustMove && strategy !== "COVERAGE_FIRST") continue;

      const candidates = [0, 1, 2, 3, 4, 5, 6];
      assignedOffs[employee.id] = candidates.sort((a, b) => {
        const peerPenaltyA = peers.has(a) && a !== current ? 1 : 0;
        const peerPenaltyB = peers.has(b) && b !== current ? 1 : 0;
        if (peerPenaltyA !== peerPenaltyB) return peerPenaltyA - peerPenaltyB;
        const demandA = demandOnWeekday(employee.id, a, primaryByEmployee, ruleByPair);
        const demandB = demandOnWeekday(employee.id, b, primaryByEmployee, ruleByPair);
        if (demandA !== demandB) return demandA - demandB;
        const prefA = a === employee.preferredWeeklyOff ? 0 : 1;
        const prefB = b === employee.preferredWeeklyOff ? 0 : 1;
        if (prefA !== prefB) return prefA - prefB;
        return a - b;
      })[0];
    }
  }

  const offDates = {};
  const preferenceOverrides = [];
  for (const employee of employees) {
    offDates[employee.id] = new Set();
    const assigned = assignedOffs[employee.id];
    const firstPrimary = (primaryByEmployee.get(employee.id) || [])[0];
    for (const date of dates) {
      if (weekdayMondayZero(parseIsoDate(date)) !== assigned) continue;
      offDates[employee.id].add(date);
      if (assigned !== employee.preferredWeeklyOff) {
        preferenceOverrides.push({
          employeeId: employee.id,
          date,
          brandId: firstPrimary?.brandId || null,
          processId: firstPrimary?.processId || null,
          preferredDay: weekdayName(employee.preferredWeeklyOff),
          assignedDay: weekdayName(assigned),
        });
      }
    }
  }
  return { offDates, preferenceOverrides };
}

function leaveMap(leaves) {
  const map = new Map();
  for (const leave of leaves.filter((row) => row.status === "APPROVED")) {
    for (const date of eachDateInclusive(leave.startDate, leave.endDate)) {
      map.set(`${leave.employeeId}|${date}`, leave);
    }
  }
  return map;
}

function employeeHasAlwaysOpen(employeeId, primaryByEmployee, ruleByPair) {
  return (primaryByEmployee.get(employeeId) || []).some((assignment) => {
    const rule = ruleByPair.get(`${assignment.brandId}|${assignment.processId}`);
    return rule?.calendarType === "ALWAYS_OPEN";
  });
}

function buildEntries(snapshot, dates, offDates, overrides) {
  const { employees, holidays, leaves, rules, assignments } = snapshot;
  const holidaySet = new Set(holidays.map((row) => row.date));
  const approved = leaveMap(leaves);
  const { primaryByEmployee } = indexAssignments(assignments);
  const ruleByPair = new Map(rules.map((rule) => [`${rule.brandId}|${rule.processId}`, rule]));
  const overrideMap = new Map((overrides || []).map((row) => [`${row.employeeId}|${row.date}`, row]));
  const entries = [];

  for (const employee of employees) {
    const alwaysOpen = employeeHasAlwaysOpen(employee.id, primaryByEmployee, ruleByPair);
    for (const date of dates) {
      const leave = approved.get(`${employee.id}|${date}`);
      let status = "WORKING";
      if (leave) status = leave.type;
      else if (holidaySet.has(date) && !alwaysOpen) status = "PUBLIC_HOLIDAY";
      else if (offDates[employee.id].has(date)) status = "WEEKLY_OFF";

      const override = overrideMap.get(`${employee.id}|${date}`);
      entries.push({
        employeeId: employee.id,
        date,
        status: override?.status || status,
        assignedBrandId: override?.assignedBrandId || null,
        assignedProcessId: override?.assignedProcessId || null,
        isManualOverride: Boolean(override),
        notes: override?.notes || null,
      });
    }
  }
  return entries;
}

function coveringEmployees(rule, date, entriesByKey, primaryByPair, backupByPair) {
  const key = `${rule.brandId}|${rule.processId}`;
  const covering = [];
  for (const employeeId of primaryByPair.get(key) || []) {
    const entry = entriesByKey.get(`${employeeId}|${date}`);
    if (entry && entry.status === "WORKING") covering.push(employeeId);
  }
  for (const employeeId of backupByPair.get(key) || []) {
    const entry = entriesByKey.get(`${employeeId}|${date}`);
    if (
      entry &&
      entry.status === "BACKUP_COVERAGE" &&
      entry.assignedBrandId === rule.brandId &&
      entry.assignedProcessId === rule.processId
    ) {
      covering.push(employeeId);
    }
  }
  for (const entry of entriesByKey.values()) {
    if (
      entry.date === date &&
      entry.status === "BACKUP_COVERAGE" &&
      entry.assignedBrandId === rule.brandId &&
      entry.assignedProcessId === rule.processId &&
      !covering.includes(entry.employeeId)
    ) {
      covering.push(entry.employeeId);
    }
  }
  return covering;
}

function coverageStatus(required, working, usedBackup) {
  if (required === 0) return "NOT_OPERATING";
  if (working === 0) return "UNCOVERED";
  if (working < required) return "UNDERSTAFFED";
  if (usedBackup) return "BACKUP_COVERED";
  return "COVERED";
}

export function evaluateCoverage(snapshot, entries, month) {
  const dates = monthDates(month);
  const holidaySet = new Set(snapshot.holidays.map((row) => row.date));
  const { primaryByPair, backupByPair } = indexAssignments(snapshot.assignments);
  const entriesByKey = new Map(entries.map((entry) => [`${entry.employeeId}|${entry.date}`, entry]));
  const brandById = Object.fromEntries(snapshot.brands.map((brand) => [brand.id, brand]));
  const processById = Object.fromEntries(snapshot.processes.map((process) => [process.id, process]));
  const coverage = [];

  for (const date of dates) {
    const isHoliday = holidaySet.has(date);
    for (const rule of snapshot.rules) {
      const required = requiredStaffing(rule, date, isHoliday);
      const covering = required === 0 ? [] : coveringEmployees(rule, date, entriesByKey, primaryByPair, backupByPair);
      const usedBackup = covering.some((employeeId) => entriesByKey.get(`${employeeId}|${date}`)?.status === "BACKUP_COVERAGE");
      coverage.push({
        date,
        brandId: rule.brandId,
        brandName: brandById[rule.brandId]?.name,
        processId: rule.processId,
        processCode: processById[rule.processId]?.code,
        processName: processById[rule.processId]?.name,
        calendarType: rule.calendarType,
        isOperating: required > 0,
        requiredStaffing: required,
        workingCount: covering.length,
        coveringEmployeeIds: covering,
        status: coverageStatus(required, covering.length, usedBackup),
      });
    }
  }
  return coverage;
}

function applyConfiguredBackups(snapshot, entries, month) {
  const dates = monthDates(month);
  const holidaySet = new Set(snapshot.holidays.map((row) => row.date));
  const { backupByPair, primaryByPair } = indexAssignments(snapshot.assignments);
  const entriesByKey = new Map(entries.map((entry) => [`${entry.employeeId}|${entry.date}`, entry]));
  const usedBackup = {};

  const rules = [...snapshot.rules].sort((a, b) => `${a.brandId}${a.processId}`.localeCompare(`${b.brandId}${b.processId}`));

  for (const date of dates) {
    usedBackup[date] = new Set();
    const isHoliday = holidaySet.has(date);
    for (const rule of rules) {
      const required = requiredStaffing(rule, date, isHoliday);
      if (required === 0) continue;
      let covering = coveringEmployees(rule, date, entriesByKey, primaryByPair, backupByPair);
      const candidates = [...(backupByPair.get(`${rule.brandId}|${rule.processId}`) || [])].sort();
      for (const employeeId of candidates) {
        if (covering.length >= required) break;
        if (usedBackup[date].has(employeeId)) continue;
        const entry = entriesByKey.get(`${employeeId}|${date}`);
        if (!entry || entry.status !== "WORKING" || entry.isManualOverride) continue;
        entry.status = "BACKUP_COVERAGE";
        entry.assignedBrandId = rule.brandId;
        entry.assignedProcessId = rule.processId;
        usedBackup[date].add(employeeId);
        covering = coveringEmployees(rule, date, entriesByKey, primaryByPair, backupByPair);
      }
    }
  }
  return entries;
}

export function computeMetrics(coverage, conflicts, employees, leaves, rosterStatus) {
  const operating = coverage.filter((slot) => slot.requiredStaffing > 0);
  const required = operating.reduce((sum, slot) => sum + slot.requiredStaffing, 0);
  const filled = operating.reduce((sum, slot) => sum + Math.min(slot.workingCount, slot.requiredStaffing), 0);
  const coveragePercent = required === 0 ? 0 : Math.round((filled / required) * 1000) / 10;
  return {
    totalEmployees: employees.length,
    activeEmployees: employees.filter((row) => row.employmentStatus === "ACTIVE").length,
    coveragePercent,
    requiredSlots: required,
    filledSlots: filled,
    hardConflicts: conflicts.filter((row) => row.severity === "HARD" && !row.resolved).length,
    softWarnings: conflicts.filter((row) => row.severity === "SOFT" && !row.resolved).length,
    pendingLeaves: leaves.filter((row) => row.status === "PENDING").length,
    rosterStatus: rosterStatus || "DRAFT",
    uncoveredSlots: operating.filter((slot) => slot.status === "UNCOVERED").length,
    understaffedSlots: operating.filter((slot) => slot.status === "UNDERSTAFFED").length,
  };
}

export function generateRoster(snapshot, month, options = {}) {
  const strategy = options.strategy || "BALANCED";
  const dates = monthDates(month);
  const { offDates, preferenceOverrides } = assignWeeklyOffs(snapshot, dates, strategy);
  let entries = buildEntries(snapshot, dates, offDates, options.manualOverrides);
  entries = applyConfiguredBackups(snapshot, entries, month);
  const coverage = evaluateCoverage(snapshot, entries, month);
  const conflicts = validateRoster({
    entries,
    coverage,
    employees: snapshot.employees,
    brands: snapshot.brands,
    processes: snapshot.processes,
    assignments: snapshot.assignments,
    leaves: snapshot.leaves,
    holidays: snapshot.holidays,
    preferenceOverrides,
  });
  const metrics = computeMetrics(coverage, conflicts, snapshot.employees, snapshot.leaves, options.rosterStatus);
  return { month, strategy, entries, coverage, conflicts, metrics, preferenceOverrides };
}

export function revalidateRoster(snapshot, entries, month, rosterStatus) {
  const coverage = evaluateCoverage(snapshot, entries, month);
  const conflicts = validateRoster({
    entries,
    coverage,
    employees: snapshot.employees,
    brands: snapshot.brands,
    processes: snapshot.processes,
    assignments: snapshot.assignments,
    leaves: snapshot.leaves,
    holidays: snapshot.holidays,
    preferenceOverrides: [],
  });
  const metrics = computeMetrics(coverage, conflicts, snapshot.employees, snapshot.leaves, rosterStatus);
  return { coverage, conflicts, metrics };
}

export { formatIsoDate };
