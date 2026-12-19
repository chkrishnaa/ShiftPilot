import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../.env") });
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

const prisma = new PrismaClient();
const PASSWORD = "Pilot@2026";

const processes = [
  { id: "proc_cs", code: "CS", name: "Customer Support", description: "Inbound chat, email, and voice support." },
  { id: "proc_acc", code: "ACC", name: "Abandoned Cart Conversion", description: "Checkout recovery outreach." },
  { id: "proc_ret", code: "RET", name: "Retention", description: "Repeat purchase and subscription saves." },
  { id: "proc_ndr", code: "NDR", name: "Non-Delivery Resolution", description: "Courier exceptions and reattempts." },
  { id: "proc_esc", code: "ESC", name: "Escalations", description: "Priority complaints and chargebacks." },
  { id: "proc_qa", code: "QA", name: "Quality Assurance", description: "Ticket audits and coaching reviews.", isCustom: true },
];

const pods = [
  { id: "pod_aurora", code: "AURORA", name: "Aurora Care Desk", leadEmployeeId: "emp_01" },
  { id: "pod_meridian", code: "MERIDIAN", name: "Meridian Lifestyle Desk", leadEmployeeId: "emp_02" },
  { id: "pod_harbor", code: "HARBOR", name: "Harbor Home Desk", leadEmployeeId: "emp_03" },
  { id: "pod_summit", code: "SUMMIT", name: "Summit Devices Desk", leadEmployeeId: "emp_04" },
];

const employees = [
  ["emp_01", "SP-E01", "Meera Kapoor", "meera.kapoor@shiftpilot.local", "9811100101", "pod_aurora", "Pod Lead", true, false, 6, 6, "FIXED", ["CS", "ESC", "QA"]],
  ["emp_02", "SP-E02", "Rohan Iyer", "rohan.iyer@shiftpilot.local", "9811100102", "pod_meridian", "Pod Lead", true, false, 6, 6, "FIXED", ["CS", "RET", "QA"]],
  ["emp_03", "SP-E03", "Fatima Qureshi", "fatima.qureshi@shiftpilot.local", "9811100103", "pod_harbor", "Pod Lead", true, false, 6, 6, "FIXED", ["CS", "NDR", "QA"]],
  ["emp_04", "SP-E04", "Dev Malhotra", "dev.malhotra@shiftpilot.local", "9811100104", "pod_summit", "Pod Lead", true, false, 6, 6, "FIXED", ["CS", "ESC", "QA"]],
  ["emp_05", "SP-E05", "Kavya Nair", "kavya.nair@shiftpilot.local", "9811100105", "pod_aurora", "Brand Specialist", false, false, 2, 2, "FIXED", ["CS", "ACC"]],
  ["emp_06", "SP-E06", "Arjun Sethi", "arjun.sethi@shiftpilot.local", "9811100106", "pod_aurora", "Brand Specialist", false, false, 0, 0, "FIXED", ["CS", "ACC", "RET"]],
  ["emp_07", "SP-E07", "Nisha Verma", "nisha.verma@shiftpilot.local", "9811100107", "pod_aurora", "Brand Specialist", false, false, 1, 5, "ROTATIONAL", ["CS", "RET"]],
  ["emp_08", "SP-E08", "Imran Qadri", "imran.qadri@shiftpilot.local", "9811100108", "pod_aurora", "Queue Associate", false, false, 3, 3, "ROTATIONAL", ["CS"]],
  ["emp_09", "SP-E09", "Leela Menon", "leela.menon@shiftpilot.local", "9811100109", "pod_aurora", "Queue Associate", false, false, 4, 4, "ROTATIONAL", ["CS"]],
  ["emp_10", "SP-E10", "Tara Bedi", "tara.bedi@shiftpilot.local", "9811100110", "pod_aurora", "Floater", false, true, 6, 5, "ROTATIONAL", ["CS", "ACC", "RET", "ESC"]],
  ["emp_11", "SP-E11", "Yash Kulkarni", "yash.kulkarni@shiftpilot.local", "9811100111", "pod_aurora", "Multi-brand Owner", false, false, 1, 1, "FIXED", ["CS", "NDR"]],
  ["emp_12", "SP-E12", "Sana Rizvi", "sana.rizvi@shiftpilot.local", "9811100112", "pod_aurora", "Brand Specialist", false, false, 5, 5, "FIXED", ["CS", "ACC"]],
  ["emp_13", "SP-E13", "Kabir Anand", "kabir.anand@shiftpilot.local", "9811100113", "pod_meridian", "Brand Specialist", false, false, 0, 6, "ROTATIONAL", ["CS", "RET"]],
  ["emp_14", "SP-E14", "Pooja Reddy", "pooja.reddy@shiftpilot.local", "9811100114", "pod_meridian", "Brand Specialist", false, false, 2, 2, "FIXED", ["CS", "ACC"]],
  ["emp_15", "SP-E15", "Neil Dsouza", "neil.dsouza@shiftpilot.local", "9811100115", "pod_meridian", "Queue Associate", false, false, 3, 3, "ROTATIONAL", ["CS", "NDR"]],
  ["emp_16", "SP-E16", "Aditi Bose", "aditi.bose@shiftpilot.local", "9811100116", "pod_meridian", "Queue Associate", false, false, 4, 4, "ROTATIONAL", ["CS", "NDR"]],
  ["emp_17", "SP-E17", "Harsh Vora", "harsh.vora@shiftpilot.local", "9811100117", "pod_meridian", "Floater", false, true, 6, 0, "ROTATIONAL", ["CS", "ACC", "RET", "NDR"]],
  ["emp_18", "SP-E18", "Ritika Shah", "ritika.shah@shiftpilot.local", "9811100118", "pod_meridian", "Brand Specialist", false, false, 1, 1, "FIXED", ["CS", "ESC"]],
  ["emp_19", "SP-E19", "Omar Siddiqui", "omar.siddiqui@shiftpilot.local", "9811100119", "pod_meridian", "Brand Specialist", false, false, 5, 5, "FIXED", ["CS", "RET"]],
  ["emp_20", "SP-E20", "Diya Krishnan", "diya.krishnan@shiftpilot.local", "9811100120", "pod_harbor", "Brand Specialist", false, false, 0, 0, "FIXED", ["CS", "NDR"]],
  ["emp_21", "SP-E21", "Manav Gill", "manav.gill@shiftpilot.local", "9811100121", "pod_harbor", "Brand Specialist", false, false, 2, 2, "FIXED", ["CS", "ACC"]],
  ["emp_22", "SP-E22", "Ira Banerjee", "ira.banerjee@shiftpilot.local", "9811100122", "pod_harbor", "Queue Associate", false, false, 3, 3, "ROTATIONAL", ["CS"]],
  ["emp_23", "SP-E23", "Zoya Khan", "zoya.khan@shiftpilot.local", "9811100123", "pod_harbor", "Queue Associate", false, false, 4, 1, "ROTATIONAL", ["CS", "RET"]],
  ["emp_24", "SP-E24", "Vihaan Joshi", "vihaan.joshi@shiftpilot.local", "9811100124", "pod_harbor", "Floater", false, true, 6, 6, "ROTATIONAL", ["CS", "NDR", "ACC", "QA"]],
  ["emp_25", "SP-E25", "Anika Rao", "anika.rao@shiftpilot.local", "9811100125", "pod_harbor", "Brand Specialist", false, false, 1, 1, "FIXED", ["CS", "ESC"]],
  ["emp_26", "SP-E26", "Rehan Ali", "rehan.ali@shiftpilot.local", "9811100126", "pod_harbor", "Brand Specialist", false, false, 5, 5, "FIXED", ["CS", "NDR"]],
  ["emp_27", "SP-E27", "Myra Chopra", "myra.chopra@shiftpilot.local", "9811100127", "pod_summit", "Brand Specialist", false, false, 0, 6, "ROTATIONAL", ["CS", "ESC"]],
  ["emp_28", "SP-E28", "Ayaan Pillai", "ayaan.pillai@shiftpilot.local", "9811100128", "pod_summit", "Brand Specialist", false, false, 2, 2, "FIXED", ["CS", "ACC"]],
  ["emp_29", "SP-E29", "Sia Fernandes", "sia.fernandes@shiftpilot.local", "9811100129", "pod_summit", "Queue Associate", false, false, 3, 3, "ROTATIONAL", ["CS", "QA"]],
  ["emp_30", "SP-E30", "Kunal Bhat", "kunal.bhat@shiftpilot.local", "9811100130", "pod_summit", "Queue Associate", false, false, 4, 4, "ROTATIONAL", ["CS"]],
  ["emp_31", "SP-E31", "Navya Suri", "navya.suri@shiftpilot.local", "9811100131", "pod_summit", "Floater", false, true, 6, 5, "ROTATIONAL", ["CS", "ACC", "ESC", "QA"]],
  ["emp_32", "SP-E32", "Ishaan Grover", "ishaan.grover@shiftpilot.local", "9811100132", "pod_summit", "Brand Specialist", false, false, 1, 1, "FIXED", ["CS", "NDR"]],
];

const brands = [
  ["brd_01", "MIRASKIN", "MiraSkin Botanics", "pod_aurora", "DEDICATED"],
  ["brd_02", "LUMEN", "LumenCart Home", "pod_aurora", "DEDICATED"],
  ["brd_03", "HALO", "HaloBite Nutrition", "pod_aurora", "DEDICATED"],
  ["brd_04", "FERN", "Fernlane Apparel", "pod_aurora", "SHARED"],
  ["brd_05", "COPPER", "Copperleaf Tea", "pod_aurora", "DEDICATED"],
  ["brd_06", "ORCHID", "Orchid Lane Beauty", "pod_aurora", "DEDICATED"],
  ["brd_07", "SOLARA", "Solara Wear", "pod_meridian", "SHARED"],
  ["brd_08", "SAFFRON", "Saffron Loom", "pod_meridian", "DEDICATED"],
  ["brd_09", "TRAIL", "Trailmint Outdoors", "pod_meridian", "DEDICATED"],
  ["brd_10", "KINORA", "Kinora Kids", "pod_meridian", "DEDICATED"],
  ["brd_11", "TIDE", "Tidewell Care", "pod_meridian", "DEDICATED"],
  ["brd_12", "NEST", "Nestora Living", "pod_harbor", "DEDICATED"],
  ["brd_13", "PEBBLE", "Pebble and Pine", "pod_harbor", "DEDICATED"],
  ["brd_14", "ALDER", "Alder and Oak", "pod_harbor", "SHARED"],
  ["brd_15", "BRICK", "Brick and Bloom", "pod_harbor", "DEDICATED"],
  ["brd_16", "MAPLE", "Maplebyte Studio", "pod_harbor", "DEDICATED"],
  ["brd_17", "VOLT", "Voltora Audio", "pod_summit", "SHARED"],
  ["brd_18", "NIMBUS", "Nimbus Devices", "pod_summit", "DEDICATED"],
  ["brd_19", "QUARTZ", "Quartz and Co", "pod_summit", "DEDICATED"],
  ["brd_20", "NORTH", "Northgrain Goods", "pod_summit", "DEDICATED"],
];

const rules = [
  ["brd_01", "proc_cs", "ALWAYS_OPEN", 1, {}],
  ["brd_01", "proc_acc", "MON_SAT_EXCEPT_HOLIDAY", 1, {}],
  ["brd_02", "proc_cs", "DAILY_EXCEPT_HOLIDAY", 1, {}],
  ["brd_02", "proc_acc", "MON_SAT_EXCEPT_HOLIDAY", 1, {}],
  ["brd_03", "proc_cs", "DAILY_EXCEPT_HOLIDAY", 1, {}],
  ["brd_03", "proc_ret", "MON_SAT_EXCEPT_HOLIDAY", 1, {}],
  ["brd_04", "proc_cs", "ALWAYS_OPEN", 2, { "0": 2, "5": 2 }],
  ["brd_04", "proc_esc", "DAILY_EXCEPT_HOLIDAY", 1, {}],
  ["brd_05", "proc_cs", "DAILY_EXCEPT_HOLIDAY", 1, {}],
  ["brd_05", "proc_ndr", "MON_SAT_EXCEPT_HOLIDAY", 1, {}],
  ["brd_06", "proc_cs", "ALWAYS_OPEN", 1, {}],
  ["brd_06", "proc_acc", "MON_SAT_EXCEPT_HOLIDAY", 1, {}],
  ["brd_07", "proc_cs", "DAILY_EXCEPT_HOLIDAY", 1, { "0": 2 }],
  ["brd_07", "proc_ndr", "MON_SAT_EXCEPT_HOLIDAY", 1, {}],
  ["brd_08", "proc_cs", "DAILY_EXCEPT_HOLIDAY", 1, {}],
  ["brd_08", "proc_ret", "MON_SAT_EXCEPT_HOLIDAY", 1, {}],
  ["brd_09", "proc_cs", "ALWAYS_OPEN", 1, {}],
  ["brd_09", "proc_acc", "MON_SAT_EXCEPT_HOLIDAY", 1, {}],
  ["brd_10", "proc_cs", "DAILY_EXCEPT_HOLIDAY", 1, {}],
  ["brd_11", "proc_cs", "MON_SAT_EXCEPT_HOLIDAY", 1, {}],
  ["brd_11", "proc_esc", "DAILY_EXCEPT_HOLIDAY", 1, {}],
  ["brd_12", "proc_cs", "DAILY_EXCEPT_HOLIDAY", 1, {}],
  ["brd_12", "proc_ndr", "MON_SAT_EXCEPT_HOLIDAY", 1, {}],
  ["brd_13", "proc_cs", "DAILY_EXCEPT_HOLIDAY", 1, {}],
  ["brd_13", "proc_acc", "MON_SAT_EXCEPT_HOLIDAY", 1, {}],
  ["brd_14", "proc_cs", "ALWAYS_OPEN", 2, {}],
  ["brd_14", "proc_qa", "MON_SAT_EXCEPT_HOLIDAY", 1, {}],
  ["brd_15", "proc_cs", "DAILY_EXCEPT_HOLIDAY", 1, {}],
  ["brd_16", "proc_cs", "MON_SAT_EXCEPT_HOLIDAY", 1, {}],
  ["brd_16", "proc_ndr", "DAILY_EXCEPT_HOLIDAY", 1, {}],
  ["brd_17", "proc_cs", "ALWAYS_OPEN", 1, { "5": 2 }],
  ["brd_17", "proc_esc", "DAILY_EXCEPT_HOLIDAY", 1, {}],
  ["brd_18", "proc_cs", "DAILY_EXCEPT_HOLIDAY", 1, {}],
  ["brd_18", "proc_acc", "MON_SAT_EXCEPT_HOLIDAY", 1, {}],
  ["brd_19", "proc_cs", "DAILY_EXCEPT_HOLIDAY", 1, {}],
  ["brd_19", "proc_qa", "MON_SAT_EXCEPT_HOLIDAY", 1, {}],
  ["brd_20", "proc_cs", "MON_SAT_EXCEPT_HOLIDAY", 1, {}],
  ["brd_20", "proc_ndr", "DAILY_EXCEPT_HOLIDAY", 1, {}],
  ["brd_07", "proc_acc", "MON_SAT_EXCEPT_HOLIDAY", 1, {}],
  ["brd_10", "proc_ret", "MON_SAT_EXCEPT_HOLIDAY", 1, {}],
  ["brd_15", "proc_acc", "MON_SAT_EXCEPT_HOLIDAY", 1, {}],
  ["brd_18", "proc_qa", "MON_SAT_EXCEPT_HOLIDAY", 1, {}],
];

const assignments = [
  ["emp_05", "brd_01", "proc_cs", "PRIMARY"],
  ["emp_05", "brd_01", "proc_acc", "PRIMARY"],
  ["emp_06", "brd_02", "proc_cs", "PRIMARY"],
  ["emp_06", "brd_02", "proc_acc", "PRIMARY"],
  ["emp_07", "brd_03", "proc_cs", "PRIMARY"],
  ["emp_07", "brd_03", "proc_ret", "PRIMARY"],
  ["emp_08", "brd_04", "proc_cs", "PRIMARY"],
  ["emp_09", "brd_04", "proc_cs", "PRIMARY"],
  ["emp_10", "brd_04", "proc_esc", "PRIMARY"],
  ["emp_11", "brd_05", "proc_cs", "PRIMARY"],
  ["emp_11", "brd_05", "proc_ndr", "PRIMARY"],
  ["emp_11", "brd_06", "proc_cs", "PRIMARY"],
  ["emp_11", "brd_06", "proc_acc", "PRIMARY"],
  ["emp_12", "brd_01", "proc_cs", "BACKUP"],
  ["emp_10", "brd_01", "proc_cs", "BACKUP"],
  ["emp_10", "brd_06", "proc_cs", "BACKUP"],
  ["emp_13", "brd_08", "proc_cs", "PRIMARY"],
  ["emp_13", "brd_08", "proc_ret", "PRIMARY"],
  ["emp_14", "brd_09", "proc_cs", "PRIMARY"],
  ["emp_14", "brd_09", "proc_acc", "PRIMARY"],
  ["emp_15", "brd_07", "proc_cs", "PRIMARY"],
  ["emp_16", "brd_07", "proc_cs", "PRIMARY"],
  ["emp_15", "brd_07", "proc_ndr", "PRIMARY"],
  ["emp_16", "brd_07", "proc_ndr", "PRIMARY"],
  ["emp_17", "brd_07", "proc_cs", "BACKUP"],
  ["emp_17", "brd_07", "proc_acc", "PRIMARY"],
  ["emp_18", "brd_10", "proc_cs", "PRIMARY"],
  ["emp_18", "brd_10", "proc_ret", "PRIMARY"],
  ["emp_19", "brd_11", "proc_cs", "PRIMARY"],
  ["emp_19", "brd_11", "proc_esc", "PRIMARY"],
  ["emp_20", "brd_12", "proc_cs", "PRIMARY"],
  ["emp_20", "brd_12", "proc_ndr", "PRIMARY"],
  ["emp_21", "brd_13", "proc_cs", "PRIMARY"],
  ["emp_21", "brd_13", "proc_acc", "PRIMARY"],
  ["emp_22", "brd_14", "proc_cs", "PRIMARY"],
  ["emp_23", "brd_14", "proc_cs", "PRIMARY"],
  ["emp_24", "brd_14", "proc_qa", "PRIMARY"],
  ["emp_24", "brd_14", "proc_cs", "BACKUP"],
  ["emp_25", "brd_15", "proc_cs", "PRIMARY"],
  ["emp_25", "brd_15", "proc_acc", "PRIMARY"],
  ["emp_26", "brd_16", "proc_cs", "PRIMARY"],
  ["emp_26", "brd_16", "proc_ndr", "PRIMARY"],
  ["emp_27", "brd_18", "proc_cs", "PRIMARY"],
  ["emp_27", "brd_18", "proc_acc", "PRIMARY"],
  ["emp_28", "brd_19", "proc_cs", "PRIMARY"],
  ["emp_28", "brd_19", "proc_qa", "PRIMARY"],
  ["emp_29", "brd_17", "proc_cs", "PRIMARY"],
  ["emp_30", "brd_17", "proc_cs", "PRIMARY"],
  ["emp_31", "brd_17", "proc_esc", "PRIMARY"],
  ["emp_31", "brd_17", "proc_cs", "BACKUP"],
  ["emp_32", "brd_20", "proc_cs", "PRIMARY"],
  ["emp_32", "brd_20", "proc_ndr", "PRIMARY"],
  ["emp_31", "brd_18", "proc_cs", "BACKUP"],
  ["emp_24", "brd_12", "proc_cs", "BACKUP"],
];

const holidays = [
  ["2026-12-25", "Christmas Day"],
  ["2026-12-26", "Boxing Day Observance"],
];

const leaves = [
  ["LV-01", "emp_11", "2026-12-10", "2026-12-11", "PLANNED_LEAVE", "APPROVED", "Family travel"],
  ["LV-02", "emp_05", "2026-12-18", "2026-12-18", "COMP_OFF", "APPROVED", "Worked a holiday shift"],
  ["LV-03", "emp_15", "2026-12-14", "2026-12-15", "PLANNED_LEAVE", "APPROVED", "Medical appointment"],
  ["LV-04", "emp_22", "2026-12-08", "2026-12-08", "COMP_OFF", "APPROVED", "Weekend coverage recovery"],
  ["LV-05", "emp_28", "2026-12-21", "2026-12-22", "PLANNED_LEAVE", "APPROVED", "Personal leave"],
  ["LV-06", "emp_19", "2026-12-03", "2026-12-03", "PLANNED_LEAVE", "REJECTED", "Requested peak shopping day"],
  ["LV-07", "emp_14", "2026-12-16", "2026-12-17", "PLANNED_LEAVE", "PENDING", "Planned personal leave"],
];

function dateOnly(value) {
  return new Date(`${value}T00:00:00.000Z`);
}

async function resetDatabase() {
  await prisma.auditLog.deleteMany();
  await prisma.rosterApproval.deleteMany();
  await prisma.rosterConflict.deleteMany();
  await prisma.rosterEntry.deleteMany();
  await prisma.rosterVersion.deleteMany();
  await prisma.roster.deleteMany();
  await prisma.availability.deleteMany();
  await prisma.leaveRequest.deleteMany();
  await prisma.publicHoliday.deleteMany();
  await prisma.employeeAssignment.deleteMany();
  await prisma.employeeSkill.deleteMany();
  await prisma.brandProcessRule.deleteMany();
  await prisma.user.deleteMany();
  await prisma.brand.deleteMany();
  await prisma.pod.updateMany({ data: { leadEmployeeId: null } });
  await prisma.employee.deleteMany();
  await prisma.pod.deleteMany();
  await prisma.process.deleteMany();
}

async function main() {
  await resetDatabase();
  const passwordHash = await bcrypt.hash(PASSWORD, 10);
  const processByCode = Object.fromEntries(processes.map((row) => [row.code, row.id]));

  await prisma.process.createMany({ data: processes });
  await prisma.pod.createMany({
    data: pods.map(({ leadEmployeeId, ...pod }) => pod),
  });
  await prisma.employee.createMany({
    data: employees.map(([id, code, name, email, phone, podId, jobTitle, isPodLead, isFloater, defaultWeeklyOff, preferredWeeklyOff, weeklyOffRule]) => ({
      id, code, name, email, phone, podId, jobTitle, isPodLead, isFloater,
      defaultWeeklyOff, preferredWeeklyOff, weeklyOffRule, employmentStatus: "ACTIVE",
    })),
  });
  for (const pod of pods) {
    await prisma.pod.update({ where: { id: pod.id }, data: { leadEmployeeId: pod.leadEmployeeId } });
  }
  await prisma.brand.createMany({
    data: brands.map(([id, code, name, podId, staffingModel]) => ({ id, code, name, podId, staffingModel })),
  });
  await prisma.brandProcessRule.createMany({
    data: rules.map(([brandId, processId, calendarType, minStaffing, dayMinStaffingOverrides]) => ({
      brandId, processId, calendarType, minStaffing, dayMinStaffingOverrides,
    })),
  });
  await prisma.employeeSkill.createMany({
    data: employees.flatMap(([id, , , , , , , , , , , , skills]) =>
      skills.map((code) => ({ employeeId: id, processId: processByCode[code], level: "TRAINED" })),
    ),
  });
  await prisma.employeeAssignment.createMany({
    data: assignments.map(([employeeId, brandId, processId, allocationType]) => ({
      employeeId, brandId, processId, allocationType,
    })),
  });
  await prisma.publicHoliday.createMany({
    data: holidays.map(([date, name]) => ({ date: dateOnly(date), name, isNational: true })),
  });
  await prisma.leaveRequest.createMany({
    data: leaves.map(([code, employeeId, startDate, endDate, type, status, reason]) => ({
      code, employeeId, startDate: dateOnly(startDate), endDate: dateOnly(endDate), type, status, reason,
    })),
  });

  await prisma.user.createMany({
    data: [
      { email: "ops@shiftpilot.local", passwordHash, name: "Asha Menon", role: "OPS_MANAGER" },
      { email: "aurora.lead@shiftpilot.local", passwordHash, name: "Meera Kapoor", role: "POD_LEAD", employeeId: "emp_01", podId: "pod_aurora" },
      { email: "meridian.lead@shiftpilot.local", passwordHash, name: "Rohan Iyer", role: "POD_LEAD", employeeId: "emp_02", podId: "pod_meridian" },
      { email: "harbor.lead@shiftpilot.local", passwordHash, name: "Fatima Qureshi", role: "POD_LEAD", employeeId: "emp_03", podId: "pod_harbor" },
      { email: "summit.lead@shiftpilot.local", passwordHash, name: "Dev Malhotra", role: "POD_LEAD", employeeId: "emp_04", podId: "pod_summit" },
    ],
  });

  console.log("ShiftPilot seed complete:", {
    employees: employees.length,
    brands: brands.length,
    rules: rules.length,
    assignments: assignments.length,
    leaves: leaves.length,
  });
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
