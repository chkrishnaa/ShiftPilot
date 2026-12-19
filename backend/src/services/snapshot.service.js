import { prisma, toIsoDate } from "../db/prisma.js";

export async function loadSnapshot() {
  const [employees, brands, processes, rules, assignments, holidays, leaves, pods] = await Promise.all([
    prisma.employee.findMany({ include: { skills: true }, orderBy: { code: "asc" } }),
    prisma.brand.findMany({ orderBy: { code: "asc" } }),
    prisma.process.findMany({ orderBy: { code: "asc" } }),
    prisma.brandProcessRule.findMany(),
    prisma.employeeAssignment.findMany(),
    prisma.publicHoliday.findMany({ orderBy: { date: "asc" } }),
    prisma.leaveRequest.findMany(),
    prisma.pod.findMany({ orderBy: { code: "asc" } }),
  ]);

  return {
    pods,
    employees: employees.map((employee) => ({
      ...employee,
      skills: employee.skills,
    })),
    brands,
    processes,
    rules: rules.map((rule) => ({
      ...rule,
      dayMinStaffingOverrides: rule.dayMinStaffingOverrides || {},
    })),
    assignments,
    holidays: holidays.map((holiday) => ({ ...holiday, date: toIsoDate(holiday.date) })),
    leaves: leaves.map((leave) => ({
      ...leave,
      startDate: toIsoDate(leave.startDate),
      endDate: toIsoDate(leave.endDate),
    })),
  };
}

export function serializeEntry(entry) {
  return {
    ...entry,
    date: toIsoDate(entry.date),
  };
}

export function serializeConflict(conflict) {
  return {
    ...conflict,
    date: toIsoDate(conflict.date),
  };
}
