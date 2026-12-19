import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { prisma, fromIsoDate, toIsoDate } from "../db/prisma.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { AppError, asyncHandler, ok } from "../utils/http.js";
import { writeAudit } from "../services/audit.service.js";
import { getDashboard } from "../services/dashboard.service.js";
import { answerCopilotChat } from "../services/copilot.service.js";
import {
  applyLeaveImpact,
  assignBackup,
  comparePlans,
  generateMonth,
  getRosterView,
  patchEntry,
  recommendationsFor,
  transitionRoster,
} from "../services/roster.service.js";

const router = Router();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

router.post("/auth/login", validate(loginSchema), asyncHandler(async (req, res) => {
  const user = await prisma.user.findUnique({ where: { email: req.body.email } });
  if (!user || !(await bcrypt.compare(req.body.password, user.passwordHash))) {
    throw new AppError(401, "Invalid email or password");
  }
  const token = jwt.sign({ sub: user.id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "12h",
  });
  await writeAudit({ userId: user.id, action: "LOGIN", entityType: "User", entityId: user.id });
  return ok(res, {
    token,
    user: { id: user.id, email: user.email, name: user.name, role: user.role, podId: user.podId, employeeId: user.employeeId },
  });
}));

router.get("/auth/me", requireAuth, asyncHandler(async (req, res) => {
  const { passwordHash, ...user } = req.user;
  return ok(res, user);
}));

router.use(requireAuth);

router.get("/dashboard", asyncHandler(async (req, res) => {
  return ok(res, await getDashboard(req.query.month || process.env.DEMO_MONTH || "2026-12"));
}));

const copilotChatSchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/),
  message: z.string().min(1).max(2000),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().min(1).max(4000),
      }),
    )
    .max(12)
    .default([]),
});

router.post("/copilot/chat", validate(copilotChatSchema), asyncHandler(async (req, res) => {
  return ok(res, await answerCopilotChat({ ...req.body, user: req.user }));
}));

router.get("/pods", asyncHandler(async (_req, res) => {
  const pods = await prisma.pod.findMany({
    include: {
      lead: true,
      employees: true,
      brands: true,
    },
    orderBy: { code: "asc" },
  });
  return ok(res, pods);
}));

router.post("/pods", requireRole("OPS_MANAGER"), asyncHandler(async (req, res) => {
  const pod = await prisma.pod.create({ data: { code: req.body.code, name: req.body.name } });
  await writeAudit({ userId: req.user.id, action: "POD_CREATED", entityType: "Pod", entityId: pod.id, payload: req.body });
  return ok(res, pod, 201);
}));

router.patch("/pods/:id", requireRole("OPS_MANAGER"), asyncHandler(async (req, res) => {
  const pod = await prisma.pod.update({
    where: { id: req.params.id },
    data: { name: req.body.name, code: req.body.code, leadEmployeeId: req.body.leadEmployeeId || null },
  });
  await writeAudit({ userId: req.user.id, action: "POD_UPDATED", entityType: "Pod", entityId: pod.id, payload: req.body });
  return ok(res, pod);
}));

router.get("/processes", asyncHandler(async (_req, res) => ok(res, await prisma.process.findMany({ orderBy: { code: "asc" } }))));

router.post("/processes", requireRole("OPS_MANAGER"), asyncHandler(async (req, res) => {
  const process = await prisma.process.create({
    data: {
      code: req.body.code,
      name: req.body.name,
      description: req.body.description || null,
      isCustom: req.body.isCustom ?? true,
    },
  });
  return ok(res, process, 201);
}));

router.patch("/processes/:id", requireRole("OPS_MANAGER"), asyncHandler(async (req, res) => {
  const process = await prisma.process.update({
    where: { id: req.params.id },
    data: { name: req.body.name, description: req.body.description, code: req.body.code },
  });
  return ok(res, process);
}));

router.get("/employees", asyncHandler(async (req, res) => {
  const employees = await prisma.employee.findMany({
    where: {
      podId: req.query.podId || undefined,
      employmentStatus: req.query.status || undefined,
    },
    include: { pod: true, skills: { include: { process: true } }, assignments: { include: { brand: true, process: true } } },
    orderBy: { code: "asc" },
  });
  return ok(res, employees);
}));

router.post("/employees", requireRole("OPS_MANAGER"), asyncHandler(async (req, res) => {
  const employee = await prisma.employee.create({
    data: {
      code: req.body.code,
      name: req.body.name,
      email: req.body.email,
      phone: req.body.phone,
      podId: req.body.podId,
      jobTitle: req.body.jobTitle || "Associate",
      isPodLead: Boolean(req.body.isPodLead),
      isFloater: Boolean(req.body.isFloater),
      employmentStatus: req.body.employmentStatus || "ACTIVE",
      defaultWeeklyOff: Number(req.body.defaultWeeklyOff ?? 6),
      preferredWeeklyOff: Number(req.body.preferredWeeklyOff ?? 6),
      weeklyOffRule: req.body.weeklyOffRule || "FIXED",
      shift: req.body.shift || "DAY_09_18",
    },
  });
  if (Array.isArray(req.body.skillProcessIds)) {
    await prisma.employeeSkill.createMany({
      data: req.body.skillProcessIds.map((processId) => ({ employeeId: employee.id, processId })),
    });
  }
  await writeAudit({ userId: req.user.id, action: "EMPLOYEE_CREATED", entityType: "Employee", entityId: employee.id });
  return ok(res, employee, 201);
}));

router.patch("/employees/:id", requireRole("OPS_MANAGER"), asyncHandler(async (req, res) => {
  const employee = await prisma.employee.update({
    where: { id: req.params.id },
    data: {
      name: req.body.name,
      email: req.body.email,
      phone: req.body.phone,
      podId: req.body.podId,
      jobTitle: req.body.jobTitle,
      isFloater: req.body.isFloater,
      isPodLead: req.body.isPodLead,
      employmentStatus: req.body.employmentStatus,
      defaultWeeklyOff: req.body.defaultWeeklyOff,
      preferredWeeklyOff: req.body.preferredWeeklyOff,
      weeklyOffRule: req.body.weeklyOffRule,
    },
  });
  if (Array.isArray(req.body.skillProcessIds)) {
    await prisma.employeeSkill.deleteMany({ where: { employeeId: employee.id } });
    await prisma.employeeSkill.createMany({
      data: req.body.skillProcessIds.map((processId) => ({ employeeId: employee.id, processId })),
    });
  }
  return ok(res, employee);
}));

router.delete("/employees/:id", requireRole("OPS_MANAGER"), asyncHandler(async (req, res) => {
  await prisma.employee.update({ where: { id: req.params.id }, data: { employmentStatus: "INACTIVE" } });
  return ok(res, { id: req.params.id, employmentStatus: "INACTIVE" });
}));

router.get("/brands", asyncHandler(async (_req, res) => {
  const brands = await prisma.brand.findMany({
    include: {
      pod: true,
      rules: { include: { process: true } },
      assignments: { include: { employee: true, process: true } },
    },
    orderBy: { code: "asc" },
  });
  return ok(res, brands);
}));

router.post("/brands", requireRole("OPS_MANAGER"), asyncHandler(async (req, res) => {
  const brand = await prisma.brand.create({
    data: {
      code: req.body.code,
      name: req.body.name,
      podId: req.body.podId,
      staffingModel: req.body.staffingModel || "DEDICATED",
    },
  });
  return ok(res, brand, 201);
}));

router.patch("/brands/:id", requireRole("OPS_MANAGER"), asyncHandler(async (req, res) => {
  const brand = await prisma.brand.update({
    where: { id: req.params.id },
    data: { name: req.body.name, code: req.body.code, podId: req.body.podId, staffingModel: req.body.staffingModel },
  });
  return ok(res, brand);
}));

router.post("/rules", requireRole("OPS_MANAGER"), asyncHandler(async (req, res) => {
  const rule = await prisma.brandProcessRule.upsert({
    where: { brandId_processId: { brandId: req.body.brandId, processId: req.body.processId } },
    update: {
      calendarType: req.body.calendarType,
      minStaffing: Number(req.body.minStaffing || 1),
      dayMinStaffingOverrides: req.body.dayMinStaffingOverrides || {},
    },
    create: {
      brandId: req.body.brandId,
      processId: req.body.processId,
      calendarType: req.body.calendarType || "DAILY_EXCEPT_HOLIDAY",
      minStaffing: Number(req.body.minStaffing || 1),
      dayMinStaffingOverrides: req.body.dayMinStaffingOverrides || {},
    },
  });
  return ok(res, rule, 201);
}));

router.post("/assignments", requireRole("OPS_MANAGER"), asyncHandler(async (req, res) => {
  const assignment = await prisma.employeeAssignment.create({
    data: {
      employeeId: req.body.employeeId,
      brandId: req.body.brandId,
      processId: req.body.processId,
      allocationType: req.body.allocationType || "PRIMARY",
    },
  });
  return ok(res, assignment, 201);
}));

router.get("/holidays", asyncHandler(async (_req, res) => {
  const holidays = await prisma.publicHoliday.findMany({ orderBy: { date: "asc" } });
  return ok(res, holidays.map((row) => ({ ...row, date: toIsoDate(row.date) })));
}));

router.post("/holidays", requireRole("OPS_MANAGER"), asyncHandler(async (req, res) => {
  const holiday = await prisma.publicHoliday.create({
    data: { date: fromIsoDate(req.body.date), name: req.body.name, isNational: req.body.isNational ?? true },
  });
  return ok(res, { ...holiday, date: toIsoDate(holiday.date) }, 201);
}));

router.get("/leaves", asyncHandler(async (req, res) => {
  const leaves = await prisma.leaveRequest.findMany({
    where: { status: req.query.status || undefined },
    include: { employee: true },
    orderBy: { startDate: "asc" },
  });
  return ok(res, leaves.map((row) => ({ ...row, startDate: toIsoDate(row.startDate), endDate: toIsoDate(row.endDate) })));
}));

router.post("/leaves", asyncHandler(async (req, res) => {
  const count = await prisma.leaveRequest.count();
  const leave = await prisma.leaveRequest.create({
    data: {
      code: `LV-${String(count + 1).padStart(2, "0")}`,
      employeeId: req.body.employeeId,
      startDate: fromIsoDate(req.body.startDate),
      endDate: fromIsoDate(req.body.endDate),
      type: req.body.type || "PLANNED_LEAVE",
      reason: req.body.reason || null,
    },
  });
  return ok(res, leave, 201);
}));

router.post("/leaves/:id/preview", asyncHandler(async (req, res) => {
  const leave = await prisma.leaveRequest.findUnique({ where: { id: req.params.id }, include: { employee: true } });
  if (!leave) throw new AppError(404, "Leave request not found");
  const month = req.body.month || process.env.DEMO_MONTH || "2026-12";
  const before = await getRosterView(month);
  return ok(res, {
    leave: { ...leave, startDate: toIsoDate(leave.startDate), endDate: toIsoDate(leave.endDate) },
    currentMetrics: before.metrics,
    note: "Approving this leave recalculates coverage for the affected dates and records hard conflicts where demand is no longer met.",
  });
}));

router.post("/leaves/:id/approve", requireRole("OPS_MANAGER", "POD_LEAD"), asyncHandler(async (req, res) => {
  const leave = await prisma.leaveRequest.update({
    where: { id: req.params.id },
    data: { status: "APPROVED", decidedBy: req.user.id, decidedAt: new Date() },
    include: { employee: { include: { assignments: { include: { brand: true, process: true } } } } },
  });
  const roster = await applyLeaveImpact(req.user);
  await writeAudit({ userId: req.user.id, action: "LEAVE_APPROVED", entityType: "LeaveRequest", entityId: leave.id });
  return ok(res, {
    leave: { ...leave, startDate: toIsoDate(leave.startDate), endDate: toIsoDate(leave.endDate) },
    roster,
    affectedBrands: [...new Set(leave.employee.assignments.map((row) => row.brand.name))],
    affectedProcesses: [...new Set(leave.employee.assignments.map((row) => row.process.name))],
  });
}));

router.post("/leaves/:id/reject", requireRole("OPS_MANAGER", "POD_LEAD"), asyncHandler(async (req, res) => {
  const leave = await prisma.leaveRequest.update({
    where: { id: req.params.id },
    data: { status: "REJECTED", decidedBy: req.user.id, decidedAt: new Date() },
  });
  await writeAudit({ userId: req.user.id, action: "LEAVE_REJECTED", entityType: "LeaveRequest", entityId: leave.id });
  return ok(res, leave);
}));

router.get("/availability", asyncHandler(async (req, res) => {
  const month = req.query.month || process.env.DEMO_MONTH || "2026-12";
  const view = await getRosterView(month, { view: "employee", filterId: req.query.employeeId });
  return ok(res, view.entries);
}));

router.get("/rosters/:month", asyncHandler(async (req, res) => {
  return ok(res, await getRosterView(req.params.month, req.query));
}));

router.post("/rosters/:month/generate", requireRole("OPS_MANAGER"), asyncHandler(async (req, res) => {
  return ok(res, await generateMonth(req.params.month, req.body.strategy || "BALANCED", req.user));
}));

router.get("/rosters/:month/compare", asyncHandler(async (req, res) => {
  return ok(res, await comparePlans(req.params.month));
}));

router.patch("/rosters/:month/entry", requireRole("OPS_MANAGER", "POD_LEAD"), asyncHandler(async (req, res) => {
  return ok(res, await patchEntry(req.params.month, req.body, req.user));
}));

router.post("/rosters/:month/assign-backup", requireRole("OPS_MANAGER", "POD_LEAD"), asyncHandler(async (req, res) => {
  return ok(res, await assignBackup(req.params.month, req.body, req.user));
}));

router.get("/rosters/:month/recommendations", asyncHandler(async (req, res) => {
  return ok(res, await recommendationsFor(req.params.month, req.query));
}));

router.post("/rosters/:month/transition", asyncHandler(async (req, res) => {
  return ok(res, await transitionRoster(req.params.month, req.body.action, req.user, req.body.comment));
}));

router.get("/rosters/:month/export.csv", asyncHandler(async (req, res) => {
  const view = await getRosterView(req.params.month);
  const header = "employeeId,date,status,assignedBrandId,assignedProcessId,manualOverride";
  const rows = view.allEntries.map((entry) =>
    [entry.employeeId, entry.date, entry.status, entry.assignedBrandId || "", entry.assignedProcessId || "", entry.isManualOverride].join(","),
  );
  res.setHeader("Content-Type", "text/csv");
  res.setHeader("Content-Disposition", `attachment; filename="shiftpilot-${req.params.month}.csv"`);
  res.send([header, ...rows].join("\n"));
}));

router.get("/rosters/:month/export.xls", asyncHandler(async (req, res) => {
  const view = await getRosterView(req.params.month);
  const employeeById = Object.fromEntries((view.employees || []).map((employee) => [employee.id, employee]));
  const rows = [
    ["Employee", "Code", "Date", "Status", "Brand", "Process", "Manual override"],
    ...view.allEntries.map((entry) => [
      employeeById[entry.employeeId]?.name || entry.employeeId,
      employeeById[entry.employeeId]?.code || "",
      entry.date,
      entry.status,
      entry.assignedBrandId || "",
      entry.assignedProcessId || "",
      entry.isManualOverride ? "yes" : "no",
    ]),
  ];
  const xmlRows = rows
    .map((row) => `<Row>${row.map((cell) => `<Cell><Data ss:Type="String">${String(cell).replaceAll("&", "&amp;").replaceAll("<", "&lt;")}</Data></Cell>`).join("")}</Row>`)
    .join("");
  res.setHeader("Content-Type", "application/vnd.ms-excel");
  res.setHeader("Content-Disposition", `attachment; filename="shiftpilot-${req.params.month}.xls"`);
  res.send(`<?xml version="1.0"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="Roster"><Table>${xmlRows}</Table></Worksheet></Workbook>`);
}));

router.get("/audit", requireRole("OPS_MANAGER"), asyncHandler(async (_req, res) => {
  const logs = await prisma.auditLog.findMany({
    include: { user: { select: { name: true, email: true, role: true } } },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  return ok(res, logs);
}));

router.post("/admin/reset-seed", requireRole("OPS_MANAGER"), asyncHandler(async (req, res) => {
  const { spawn } = await import("child_process");
  const path = await import("path");
  const { fileURLToPath } = await import("url");
  const seedPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../prisma/seed.js");
  await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [seedPath], { stdio: "inherit", env: process.env });
    child.on("exit", (code) => (code === 0 ? resolve() : reject(new AppError(500, "Seed reset failed"))));
  });
  const freshUser = await prisma.user.findUnique({ where: { email: req.user.email } });
  if (freshUser) {
    await writeAudit({ userId: freshUser.id, action: "DEMO_RESET", entityType: "System", entityId: "seed" });
  }
  return ok(res, { reset: true, reauthRequired: true });
}));

export default router;
