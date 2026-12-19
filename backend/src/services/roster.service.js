import { prisma, fromIsoDate, toIsoDate } from "../db/prisma.js";
import { generateRoster, revalidateRoster } from "../engine/scheduler.js";
import { recommendBackups } from "../engine/recommender.js";
import { AppError } from "../utils/http.js";
import { loadSnapshot, serializeConflict, serializeEntry } from "./snapshot.service.js";
import { writeAudit } from "./audit.service.js";

async function latestRoster(month) {
  return prisma.roster.findFirst({
    where: { month },
    orderBy: { version: "desc" },
  });
}

async function persistValidation(roster, snapshot, entries, userId) {
  const serializedEntries = entries.map((entry) => ({
    employeeId: entry.employeeId,
    date: entry.date,
    status: entry.status,
    assignedBrandId: entry.assignedBrandId,
    assignedProcessId: entry.assignedProcessId,
    isManualOverride: entry.isManualOverride,
    notes: entry.notes,
  }));
  const result = revalidateRoster(snapshot, serializedEntries, roster.month, roster.status);

  await prisma.$transaction(async (tx) => {
    await tx.rosterConflict.deleteMany({ where: { rosterId: roster.id } });
    if (result.conflicts.length) {
      await tx.rosterConflict.createMany({
        data: result.conflicts.map((conflict) => ({
          rosterId: roster.id,
          date: fromIsoDate(conflict.date),
          severity: conflict.severity,
          conflictType: conflict.conflictType,
          brandId: conflict.brandId,
          processId: conflict.processId,
          employeeId: conflict.employeeId,
          message: conflict.message,
          suggestedResolutions: conflict.suggestedResolutions || [],
          resolved: false,
        })),
      });
    }
  });

  if (userId) {
    await writeAudit({
      userId,
      action: "ROSTER_REVALIDATED",
      entityType: "Roster",
      entityId: roster.id,
      payload: { month: roster.month, hardConflicts: result.metrics.hardConflicts },
    });
  }

  return result;
}

export async function getRosterView(month, query = {}) {
  const roster = await latestRoster(month);
  if (!roster) {
    return { roster: null, entries: [], allEntries: [], coverage: [], conflicts: [], metrics: null, approvals: [], employees: [], brands: [], processes: [], pods: [], assignments: [], rules: [] };
  }
  const snapshot = await loadSnapshot();
  const entries = (await prisma.rosterEntry.findMany({ where: { rosterId: roster.id } })).map(serializeEntry);
  const conflicts = (await prisma.rosterConflict.findMany({ where: { rosterId: roster.id }, orderBy: [{ severity: "asc" }, { date: "asc" }] })).map(serializeConflict);
  const approvals = await prisma.rosterApproval.findMany({
    where: { rosterId: roster.id },
    include: { user: { select: { name: true, role: true } }, pod: { select: { name: true, code: true } } },
    orderBy: { createdAt: "desc" },
  });
  const versions = await prisma.rosterVersion.findMany({ where: { rosterId: roster.id }, orderBy: { version: "desc" } });
  const { coverage, metrics } = revalidateRoster(snapshot, entries, month, roster.status);

  let filteredEntries = entries;
  if (query.view === "pod" && query.filterId) {
    const memberIds = new Set(snapshot.employees.filter((employee) => employee.podId === query.filterId).map((employee) => employee.id));
    filteredEntries = entries.filter((entry) => memberIds.has(entry.employeeId));
  }
  if (query.view === "employee" && query.filterId) {
    filteredEntries = entries.filter((entry) => entry.employeeId === query.filterId);
  }
  if (query.view === "brand" && query.filterId) {
    const assigned = new Set(snapshot.assignments.filter((row) => row.brandId === query.filterId).map((row) => row.employeeId));
    filteredEntries = entries.filter((entry) => assigned.has(entry.employeeId) || entry.assignedBrandId === query.filterId);
  }
  if (query.view === "process" && query.filterId) {
    const assigned = new Set(snapshot.assignments.filter((row) => row.processId === query.filterId).map((row) => row.employeeId));
    filteredEntries = entries.filter((entry) => assigned.has(entry.employeeId) || entry.assignedProcessId === query.filterId);
  }

  let filteredCoverage = coverage;
  if (query.view === "brand" && query.filterId) filteredCoverage = coverage.filter((slot) => slot.brandId === query.filterId);
  if (query.view === "process" && query.filterId) filteredCoverage = coverage.filter((slot) => slot.processId === query.filterId);
  if (query.view === "pod" && query.filterId) {
    const brandIds = new Set(snapshot.brands.filter((brand) => brand.podId === query.filterId).map((brand) => brand.id));
    filteredCoverage = coverage.filter((slot) => brandIds.has(slot.brandId));
  }

  return {
    roster,
    entries: filteredEntries,
    allEntries: entries,
    coverage: filteredCoverage,
    conflicts,
    metrics,
    approvals,
    versions,
    employees: snapshot.employees,
    brands: snapshot.brands,
    processes: snapshot.processes,
    pods: snapshot.pods,
    assignments: snapshot.assignments,
    rules: snapshot.rules,
  };
}

export async function generateMonth(month, strategy, user) {
  const snapshot = await loadSnapshot();
  const generated = generateRoster(snapshot, month, { strategy, rosterStatus: "DRAFT" });
  const existing = await latestRoster(month);
  const version = existing ? existing.version + 1 : 1;

  const roster = await prisma.$transaction(async (tx) => {
    if (existing && existing.status === "PUBLISHED") {
      throw new AppError(409, "Published rosters cannot be regenerated. Reopen the roster first.");
    }
    const created = await tx.roster.create({
      data: { month, version, strategy, status: "DRAFT", generatedAt: new Date() },
    });
    await tx.rosterEntry.createMany({
      data: generated.entries.map((entry) => ({
        rosterId: created.id,
        employeeId: entry.employeeId,
        date: fromIsoDate(entry.date),
        status: entry.status,
        assignedBrandId: entry.assignedBrandId,
        assignedProcessId: entry.assignedProcessId,
        isManualOverride: entry.isManualOverride,
        notes: entry.notes,
      })),
    });
    if (generated.conflicts.length) {
      await tx.rosterConflict.createMany({
        data: generated.conflicts.map((conflict) => ({
          rosterId: created.id,
          date: fromIsoDate(conflict.date),
          severity: conflict.severity,
          conflictType: conflict.conflictType,
          brandId: conflict.brandId,
          processId: conflict.processId,
          employeeId: conflict.employeeId,
          message: conflict.message,
          suggestedResolutions: conflict.suggestedResolutions || [],
        })),
      });
    }
    await tx.rosterVersion.create({
      data: {
        rosterId: created.id,
        version,
        status: "DRAFT",
        createdBy: user?.id,
        snapshot: { metrics: generated.metrics, strategy },
      },
    });
    return created;
  });

  await writeAudit({
    userId: user?.id,
    action: "ROSTER_GENERATED",
    entityType: "Roster",
    entityId: roster.id,
    payload: { month, strategy, version, metrics: generated.metrics },
  });

  return getRosterView(month);
}

export async function comparePlans(month) {
  const snapshot = await loadSnapshot();
  return ["BALANCED", "COVERAGE_FIRST", "PREFERENCE_FIRST"].map((strategy) => {
    const plan = generateRoster(snapshot, month, { strategy });
    return { strategy, metrics: plan.metrics };
  });
}

export async function patchEntry(month, payload, user) {
  const roster = await latestRoster(month);
  if (!roster) throw new AppError(404, "Generate a roster before editing cells");
  if (roster.status === "PUBLISHED") throw new AppError(409, "Published rosters are locked");

  await prisma.rosterEntry.update({
    where: {
      rosterId_employeeId_date: {
        rosterId: roster.id,
        employeeId: payload.employeeId,
        date: fromIsoDate(payload.date),
      },
    },
    data: {
      status: payload.status,
      assignedBrandId: payload.assignedBrandId || null,
      assignedProcessId: payload.assignedProcessId || null,
      isManualOverride: true,
      notes: payload.notes || "Manual override",
    },
  });

  const snapshot = await loadSnapshot();
  const entries = (await prisma.rosterEntry.findMany({ where: { rosterId: roster.id } })).map(serializeEntry);
  await persistValidation(roster, snapshot, entries, user.id);
  await writeAudit({
    userId: user.id,
    action: "ROSTER_ENTRY_PATCHED",
    entityType: "RosterEntry",
    entityId: `${payload.employeeId}:${payload.date}`,
    payload,
  });
  return getRosterView(month);
}

export async function assignBackup(month, payload, user) {
  const roster = await latestRoster(month);
  if (!roster) throw new AppError(404, "Generate a roster first");
  if (roster.status === "PUBLISHED") throw new AppError(409, "Published rosters are locked");

  await prisma.rosterEntry.update({
    where: {
      rosterId_employeeId_date: {
        rosterId: roster.id,
        employeeId: payload.employeeId,
        date: fromIsoDate(payload.date),
      },
    },
    data: {
      status: "BACKUP_COVERAGE",
      assignedBrandId: payload.brandId,
      assignedProcessId: payload.processId,
      isManualOverride: true,
      notes: payload.notes || "Backup coverage assigned",
    },
  });

  const snapshot = await loadSnapshot();
  const entries = (await prisma.rosterEntry.findMany({ where: { rosterId: roster.id } })).map(serializeEntry);
  await persistValidation(roster, snapshot, entries, user.id);
  await writeAudit({
    userId: user.id,
    action: "BACKUP_ASSIGNED",
    entityType: "Roster",
    entityId: roster.id,
    payload,
  });
  return getRosterView(month);
}

export async function applyLeaveImpact(user) {
  const month = process.env.DEMO_MONTH || "2026-12";
  const roster = await latestRoster(month);
  if (!roster) return null;
  const snapshot = await loadSnapshot();
  const entries = (await prisma.rosterEntry.findMany({ where: { rosterId: roster.id } })).map(serializeEntry);
  const approved = snapshot.leaves.filter((leave) => leave.status === "APPROVED");
  for (const leave of approved) {
    const start = leave.startDate;
    const end = leave.endDate;
    for (const entry of entries) {
      if (entry.employeeId === leave.employeeId && entry.date >= start && entry.date <= end && !entry.isManualOverride) {
        entry.status = leave.type;
        entry.assignedBrandId = null;
        entry.assignedProcessId = null;
      }
    }
  }
  await prisma.$transaction(
    entries.map((entry) =>
      prisma.rosterEntry.update({
        where: {
          rosterId_employeeId_date: {
            rosterId: roster.id,
            employeeId: entry.employeeId,
            date: fromIsoDate(entry.date),
          },
        },
        data: {
          status: entry.status,
          assignedBrandId: entry.assignedBrandId,
          assignedProcessId: entry.assignedProcessId,
        },
      }),
    ),
  );
  await persistValidation(roster, snapshot, entries, user?.id);
  return getRosterView(month);
}

export async function transitionRoster(month, action, user, comment) {
  const roster = await latestRoster(month);
  if (!roster) throw new AppError(404, "Roster not found");
  const conflicts = await prisma.rosterConflict.count({ where: { rosterId: roster.id, severity: "HARD", resolved: false } });

  const nextStatus = {
    SUBMIT_REVIEW: "IN_REVIEW",
    POD_APPROVE: roster.status,
    OPS_APPROVE: "APPROVED",
    PUBLISH: "PUBLISHED",
    REOPEN: "DRAFT",
    REJECT: "DRAFT",
  }[action];

  if (!nextStatus) throw new AppError(400, "Unknown approval action");
  if (action === "PUBLISH" && conflicts > 0) {
    throw new AppError(409, "A roster with unresolved hard conflicts cannot be published");
  }
  if (action === "POD_APPROVE" && user.role !== "POD_LEAD" && user.role !== "OPS_MANAGER") {
    throw new AppError(403, "Only pod leads or operations managers can record pod review");
  }
  if (["OPS_APPROVE", "PUBLISH", "REOPEN"].includes(action) && user.role !== "OPS_MANAGER") {
    throw new AppError(403, "Only the operations manager can perform this action");
  }

  const updated = await prisma.roster.update({
    where: { id: roster.id },
    data: {
      status: nextStatus,
      publishedAt: action === "PUBLISH" ? new Date() : roster.publishedAt,
    },
  });
  await prisma.rosterApproval.create({
    data: {
      rosterId: roster.id,
      podId: user.podId,
      userId: user.id,
      action,
      comment: comment || null,
    },
  });
  await prisma.rosterVersion.create({
    data: {
      rosterId: roster.id,
      version: roster.version,
      status: updated.status,
      createdBy: user.id,
      snapshot: { action, comment: comment || null },
    },
  }).catch(() => null);
  await writeAudit({
    userId: user.id,
    action: `ROSTER_${action}`,
    entityType: "Roster",
    entityId: roster.id,
    payload: { month, status: updated.status },
  });
  return getRosterView(month);
}

export async function recommendationsFor(month, query) {
  const view = await getRosterView(month);
  const snapshot = await loadSnapshot();
  const brand = snapshot.brands.find((row) => row.id === query.brandId);
  if (!brand) throw new AppError(404, "Brand not found");
  const statuses = {};
  for (const entry of view.allEntries.filter((row) => row.date === query.date)) {
    statuses[entry.employeeId] = entry.status;
  }
  return recommendBackups({
    brand,
    processId: query.processId,
    date: query.date,
    employees: snapshot.employees,
    statuses,
    assignments: snapshot.assignments,
    alreadyCovering: [],
  });
}

export { latestRoster };
