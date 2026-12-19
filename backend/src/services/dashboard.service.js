import { prisma } from "../db/prisma.js";
import { latestRoster, getRosterView } from "./roster.service.js";

export async function getDashboard(month) {
  const [employees, brands, pods, processes, pendingLeaves] = await Promise.all([
    prisma.employee.findMany(),
    prisma.brand.count(),
    prisma.pod.count(),
    prisma.process.count(),
    prisma.leaveRequest.count({ where: { status: "PENDING" } }),
  ]);

  const roster = await latestRoster(month);
  const view = roster ? await getRosterView(month) : null;

  return {
    month,
    totalEmployees: employees.length,
    activeEmployees: employees.filter((row) => row.employmentStatus === "ACTIVE").length,
    totalBrands: brands,
    operationalPods: pods,
    totalProcesses: processes,
    monthlyCoveragePercent: view?.metrics?.coveragePercent ?? null,
    hardConflicts: view?.metrics?.hardConflicts ?? 0,
    softWarnings: view?.metrics?.softWarnings ?? 0,
    pendingLeaveRequests: pendingLeaves,
    rosterPublicationStatus: roster?.status || "NOT_GENERATED",
    rosterVersion: roster?.version || null,
    coverageByDay: view
      ? Object.values(
          view.coverage.reduce((acc, slot) => {
            if (!slot.isOperating) return acc;
            acc[slot.date] ||= { date: slot.date, required: 0, filled: 0 };
            acc[slot.date].required += slot.requiredStaffing;
            acc[slot.date].filled += Math.min(slot.workingCount, slot.requiredStaffing);
            return acc;
          }, {}),
        )
      : [],
  };
}
