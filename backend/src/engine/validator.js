import { eachDateInclusive, parseIsoDate, weekdayMondayZero } from "./calendar.js";
import { recommendBackups } from "./recommender.js";

function conflict(partial) {
  return {
    severity: "HARD",
    brandId: null,
    processId: null,
    employeeId: null,
    suggestedResolutions: [],
    resolved: false,
    ...partial,
  };
}

export function validateRoster({
  entries,
  coverage,
  employees,
  brands,
  processes,
  assignments,
  leaves,
  holidays,
  preferenceOverrides,
}) {
  const conflicts = [];
  const employeeById = Object.fromEntries(employees.map((row) => [row.id, row]));
  const brandById = Object.fromEntries(brands.map((row) => [row.id, row]));
  const processById = Object.fromEntries(processes.map((row) => [row.id, row]));
  const holidaySet = new Set(holidays.map((row) => row.date));

  const statusByDate = {};
  const entryByEmpDate = {};
  for (const entry of entries) {
    statusByDate[entry.date] ||= {};
    statusByDate[entry.date][entry.employeeId] = entry.status;
    entryByEmpDate[`${entry.employeeId}|${entry.date}`] = entry;
  }

  const primaryByEmployee = {};
  for (const assignment of assignments) {
    if (assignment.allocationType !== "PRIMARY") continue;
    primaryByEmployee[assignment.employeeId] ||= [];
    primaryByEmployee[assignment.employeeId].push(assignment);
  }

  const gapsByDate = {};

  for (const slot of coverage) {
    if (!slot.isOperating || slot.requiredStaffing === 0) continue;
    const brand = brandById[slot.brandId];
    const process = processById[slot.processId];
    const covering = slot.coveringEmployeeIds || [];

    if (slot.workingCount < slot.requiredStaffing) {
      const recommendations = recommendBackups({
        brand,
        processId: slot.processId,
        date: slot.date,
        employees,
        statuses: statusByDate[slot.date] || {},
        assignments,
        alreadyCovering: covering,
      });
      const uncovered = slot.workingCount === 0;
      conflicts.push(
        conflict({
          date: slot.date,
          conflictType: uncovered ? "UNCOVERED_PROCESS" : "INSUFFICIENT_STAFFING",
          brandId: slot.brandId,
          processId: slot.processId,
          message: uncovered
            ? `${brand.name} has no coverage for ${process.name} on ${slot.date}. Required staffing is ${slot.requiredStaffing}.`
            : `${brand.name} ${process.name} is short ${slot.requiredStaffing - slot.workingCount} person(s) on ${slot.date} (${slot.workingCount}/${slot.requiredStaffing}).`,
          suggestedResolutions: recommendations,
        }),
      );
      gapsByDate[slot.date] ||= {};
      gapsByDate[slot.date][slot.brandId] ||= [];
      gapsByDate[slot.date][slot.brandId].push(slot);
    }
  }

  for (const [date, brandGaps] of Object.entries(gapsByDate)) {
    const gapBrandIds = Object.keys(brandGaps);
    if (gapBrandIds.length < 2) continue;
    for (const employee of employees) {
      const status = statusByDate[date]?.[employee.id];
      if (!["PLANNED_LEAVE", "COMP_OFF", "WEEKLY_OFF"].includes(status)) continue;
      const ownedBrands = new Set((primaryByEmployee[employee.id] || []).map((row) => row.brandId));
      const impacted = gapBrandIds.filter((brandId) => ownedBrands.has(brandId));
      if (impacted.length >= 2) {
        const names = impacted.map((id) => brandById[id].name).join(", ");
        conflicts.push(
          conflict({
            date,
            conflictType: "CROSS_BRAND_GAP",
            employeeId: employee.id,
            brandId: impacted[0],
            message: `${employee.name} is ${status.replaceAll("_", " ").toLowerCase()} on ${date}, opening simultaneous gaps on ${names}.`,
          }),
        );
      }
    }
  }

  for (const leave of leaves.filter((row) => row.status === "APPROVED")) {
    for (const date of eachDateInclusive(leave.startDate, leave.endDate)) {
      const entry = entryByEmpDate[`${leave.employeeId}|${date}`];
      if (entry && ["WORKING", "BACKUP_COVERAGE"].includes(entry.status)) {
        const employee = employeeById[leave.employeeId];
        conflicts.push(
          conflict({
            date,
            conflictType: "LEAVE_COVERAGE_VIOLATION",
            employeeId: leave.employeeId,
            message: `${employee.name} is marked ${entry.status} on ${date} during approved ${leave.type.replaceAll("_", " ").toLowerCase()}.`,
          }),
        );
      }
    }
  }

  const dates = [...new Set(entries.map((row) => row.date))].sort();
  for (const employee of employees) {
    if (employee.employmentStatus !== "ACTIVE") continue;
    for (let i = 0; i <= dates.length - 7; i += 1) {
      const window = dates.slice(i, i + 7);
      const statuses = window.map((date) => entryByEmpDate[`${employee.id}|${date}`]?.status);
      const worked = statuses.filter((status) => status === "WORKING" || status === "BACKUP_COVERAGE").length;
      const offs = statuses.filter((status) => status === "WEEKLY_OFF").length;
      if (worked === 7 && offs === 0) {
        conflicts.push(
          conflict({
            date: window[6],
            conflictType: "WEEKLY_OFF_CONFLICT",
            employeeId: employee.id,
            message: `${employee.name} has no weekly off between ${window[0]} and ${window[6]}.`,
          }),
        );
        break;
      }
    }
  }

  for (const entry of entries) {
    const employee = employeeById[entry.employeeId];
    if (!employee) {
      conflicts.push(
        conflict({
          date: entry.date,
          conflictType: "INVALID_ASSIGNMENT",
          employeeId: entry.employeeId,
          message: `Roster entry references unknown employee ${entry.employeeId} on ${entry.date}.`,
        }),
      );
      continue;
    }

    if (holidaySet.has(entry.date) && ["WORKING", "BACKUP_COVERAGE"].includes(entry.status)) {
      const ownsAlwaysOpen = (primaryByEmployee[employee.id] || []).some((assignment) => {
        const rule = coverage.find(
          (slot) => slot.brandId === assignment.brandId && slot.processId === assignment.processId && slot.date === entry.date,
        );
        return rule?.calendarType === "ALWAYS_OPEN";
      });
      if (!ownsAlwaysOpen && !entry.isManualOverride) {
        conflicts.push(
          conflict({
            date: entry.date,
            conflictType: "PUBLIC_HOLIDAY_RULE",
            employeeId: employee.id,
            message: `${employee.name} is scheduled to work on public holiday ${entry.date} without an always-open assignment.`,
          }),
        );
      }
    }

    if (entry.status === "BACKUP_COVERAGE") {
      if (!entry.assignedBrandId || !entry.assignedProcessId) {
        conflicts.push(
          conflict({
            date: entry.date,
            conflictType: "INVALID_ASSIGNMENT",
            employeeId: employee.id,
            message: `${employee.name} is marked backup on ${entry.date} without a brand and process assignment.`,
          }),
        );
      } else {
        const skilled = (employee.skills || []).some((skill) => (skill.processId || skill) === entry.assignedProcessId);
        if (!skilled && !employee.isPodLead) {
          conflicts.push(
            conflict({
              date: entry.date,
              conflictType: "INVALID_ASSIGNMENT",
              employeeId: employee.id,
              brandId: entry.assignedBrandId,
              processId: entry.assignedProcessId,
              message: `${employee.name} is assigned backup on ${entry.date} without the required process skill.`,
            }),
          );
        }
      }
    }

    if (["WORKING", "BACKUP_COVERAGE"].includes(entry.status)) {
      const owned = primaryByEmployee[employee.id] || [];
      const brandsToday = new Set(owned.map((row) => row.brandId));
      if (entry.assignedBrandId) brandsToday.add(entry.assignedBrandId);
      if (brandsToday.size > 3) {
        conflicts.push(
          conflict({
            date: entry.date,
            conflictType: "SHIFT_OVERLOAD",
            employeeId: employee.id,
            message: `${employee.name} is responsible for ${brandsToday.size} brands on ${entry.date}, above the limit of 3.`,
          }),
        );
      }
    }
  }

  const seenSlots = new Set();
  for (const entry of entries) {
    const key = `${entry.employeeId}|${entry.date}`;
    if (seenSlots.has(key)) {
      conflicts.push(
        conflict({
          date: entry.date,
          conflictType: "DOUBLE_BOOKING",
          employeeId: entry.employeeId,
          message: `${employeeById[entry.employeeId]?.name || entry.employeeId} has more than one roster status on ${entry.date}.`,
        }),
      );
    }
    seenSlots.add(key);
  }

  for (const override of preferenceOverrides || []) {
    const employee = employeeById[override.employeeId];
    conflicts.push(
      conflict({
        date: override.date,
        severity: "SOFT",
        conflictType: "PREFERENCE_OVERRIDDEN",
        employeeId: override.employeeId,
        brandId: override.brandId,
        processId: override.processId,
        message: `${employee.name}'s preferred weekly off (${override.preferredDay}) was moved to ${override.assignedDay} to protect client coverage.`,
      }),
    );
  }

  return conflicts;
}

export function weekdayLabel(isoDate) {
  return weekdayMondayZero(parseIsoDate(isoDate));
}
