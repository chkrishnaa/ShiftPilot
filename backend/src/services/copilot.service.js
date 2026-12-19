import { computeMetrics } from "../engine/scheduler.js";
import { loadSnapshot } from "./snapshot.service.js";
import { getRosterView } from "./roster.service.js";

const SYSTEM_PROMPT = [
  "You are the read-only ShiftPilot Copilot for workforce scheduling.",
  "Always call the provided tools before answering questions about people, brands, gaps, leave, pods, or publication.",
  "Use only tool results and the overview summary. Cite employee codes, brand names, dates (YYYY-MM-DD), conflict types, and backup names.",
  "Never invent people, coverage numbers, or assignments.",
  "You cannot generate a roster, approve leave, assign a backup, or publish. Tell the user which ShiftPilot screen performs that action.",
  "Answer concisely in plain language.",
].join(" ");

const MONTH_WORDS = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4,
  may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9,
  september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12,
};

const TOOL_DECLARATIONS = [
  {
    name: "get_overview",
    description: "Monthly coverage, hard conflicts, soft warnings, pending leave, roster status, and whether publication is blocked.",
    parameters: { type: "OBJECT", properties: {} },
  },
  {
    name: "get_employee",
    description: "Look up one employee by name or code, including pod, skills, assignments, leave, and optional day status.",
    parameters: {
      type: "OBJECT",
      properties: {
        employee_query: { type: "STRING", description: "Employee name or code such as SP-E14" },
        date: { type: "STRING", description: "Optional date YYYY-MM-DD" },
      },
      required: ["employee_query"],
    },
  },
  {
    name: "get_gaps_on_date",
    description: "List uncovered or understaffed brand processes on one date, with ranked backup suggestions.",
    parameters: {
      type: "OBJECT",
      properties: {
        date: { type: "STRING", description: "Date YYYY-MM-DD" },
        brand_query: { type: "STRING", description: "Optional brand name or code" },
      },
      required: ["date"],
    },
  },
  {
    name: "get_brand",
    description: "Brand pod, process rules, assigned staff, and hard conflict dates.",
    parameters: {
      type: "OBJECT",
      properties: {
        brand_query: { type: "STRING", description: "Brand name or code" },
      },
      required: ["brand_query"],
    },
  },
  {
    name: "get_pod",
    description: "Pod membership, brands, and share of hard conflicts. Omit pod_query to list every visible pod.",
    parameters: {
      type: "OBJECT",
      properties: {
        pod_query: { type: "STRING", description: "Optional pod name or code" },
      },
    },
  },
  {
    name: "get_leaves",
    description: "Leave and comp-off requests in the month, including pending items and the brands an employee currently covers.",
    parameters: {
      type: "OBJECT",
      properties: {
        employee_query: { type: "STRING", description: "Optional employee name or code" },
        status: { type: "STRING", description: "Optional PENDING, APPROVED, or REJECTED" },
      },
    },
  },
  {
    name: "get_publish_blockers",
    description: "Explain whether the latest roster can be published and list the main hard conflicts blocking publication.",
    parameters: { type: "OBJECT", properties: {} },
  },
];

const OPENAI_TOOLS = TOOL_DECLARATIONS.map((decl) => ({
  type: "function",
  function: {
    name: decl.name,
    description: decl.description,
    parameters: {
      type: "object",
      properties: Object.fromEntries(
        Object.entries(decl.parameters.properties || {}).map(([key, value]) => [
          key,
          { type: String(value.type).toLowerCase(), description: value.description },
        ]),
      ),
      ...(decl.parameters.required ? { required: decl.parameters.required } : {}),
    },
  },
}));

function normalize(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function padDate(year, month, day) {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function extractDates(message, month) {
  const found = new Set();
  const [year, monthNum] = month.split("-").map(Number);
  const text = String(message || "");
  for (const match of text.match(/\b\d{4}-\d{2}-\d{2}\b/g) || []) found.add(match);
  if (/\b(christmas|xmas)\b/i.test(text)) found.add(`${month}-25`);

  const dayThenMonth = /\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/gi;
  const monthThenDay = /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})(?:st|nd|rd|th)?\b/gi;
  for (const match of text.matchAll(dayThenMonth)) {
    const monthWord = MONTH_WORDS[match[2].toLowerCase()];
    if (monthWord === monthNum) found.add(padDate(year, monthWord, Number(match[1])));
  }
  for (const match of text.matchAll(monthThenDay)) {
    const monthWord = MONTH_WORDS[match[1].toLowerCase()];
    if (monthWord === monthNum) found.add(padDate(year, monthWord, Number(match[2])));
  }
  return [...found].filter((date) => date.startsWith(month)).sort();
}

function matchByName(query, rows, fields) {
  const q = normalize(query);
  if (!q) return null;
  const scored = rows
    .map((row) => {
      const labels = fields.map((field) => normalize(row[field])).filter(Boolean);
      const exact = labels.some((label) => q === label || q.includes(label));
      const partial = labels.some((label) => label.includes(q) || q.split(" ").some((part) => part.length > 2 && label.includes(part)));
      return { row, score: exact ? 2 : partial ? 1 : 0, length: Math.max(...labels.map((label) => label.length), 0) };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || b.length - a.length);
  return scored[0]?.row || null;
}

export function matchEmployee(query, employees) {
  return matchByName(query, employees, ["name", "code", "id"]);
}

export function matchBrand(query, brands) {
  return matchByName(query, brands, ["name", "code", "id"]);
}

export function matchPod(query, pods) {
  return matchByName(query, pods, ["name", "code", "id"]);
}

function remember(context, citation) {
  if (!citation?.id || !citation?.label) return;
  if (context.citations.some((row) => row.type === citation.type && row.id === citation.id)) return;
  if (context.citations.length >= 8) return;
  context.citations.push(citation);
}

function employeeCite(employee) {
  return { type: "employee", id: employee.id, label: `${employee.name} (${employee.code})`, href: "/availability" };
}

function brandCite(brand) {
  return { type: "brand", id: brand.id, label: brand.name, href: "/brands" };
}

function processName(context, processId) {
  return context.snapshot.processes.find((row) => row.id === processId)?.name || processId;
}

function brandName(context, brandId) {
  return context.snapshot.brands.find((row) => row.id === brandId)?.name || brandId;
}

function employeeName(context, employeeId) {
  const employee = context.snapshot.employees.find((row) => row.id === employeeId);
  return employee ? `${employee.name} (${employee.code})` : employeeId;
}

function hardConflicts(context) {
  return (context.view.conflicts || []).filter((row) => row.severity === "HARD" && !row.resolved);
}

function backupsText(resolutions, limit = 2) {
  const rows = (resolutions || []).slice(0, limit);
  if (!rows.length) return "No ranked backup is available.";
  return rows.map((row) => `${row.name} (${row.employeeCode || row.employeeId}, score ${row.score})`).join("; ");
}

function applyScope(snapshot, view, user) {
  if (user.role !== "POD_LEAD") {
    return { snapshot, view, scoped: false, scopeLabel: "company" };
  }
  if (!user.podId) {
    return {
      snapshot: { ...snapshot, employees: [], brands: [], assignments: [], leaves: [], pods: [], rules: [] },
      view: { ...view, entries: [], allEntries: [], coverage: [], conflicts: [], metrics: null },
      scoped: true,
      scopeLabel: "no assigned pod",
    };
  }

  const employees = snapshot.employees.filter((row) => row.podId === user.podId);
  const employeeIds = new Set(employees.map((row) => row.id));
  const brands = snapshot.brands.filter((row) => row.podId === user.podId);
  const brandIds = new Set(brands.map((row) => row.id));
  const pods = snapshot.pods.filter((row) => row.id === user.podId);
  const scopedSnapshot = {
    ...snapshot,
    employees,
    brands,
    pods,
    assignments: snapshot.assignments.filter((row) => employeeIds.has(row.employeeId) || brandIds.has(row.brandId)),
    leaves: snapshot.leaves.filter((row) => employeeIds.has(row.employeeId)),
    rules: snapshot.rules.filter((row) => brandIds.has(row.brandId)),
  };

  const entries = (view.allEntries || view.entries || []).filter((row) => employeeIds.has(row.employeeId));
  const coverage = (view.coverage || []).filter((row) => brandIds.has(row.brandId));
  const conflicts = (view.conflicts || []).filter((row) => (row.brandId && brandIds.has(row.brandId)) || (row.employeeId && employeeIds.has(row.employeeId)));
  const metrics = view.roster
    ? computeMetrics(coverage, conflicts, employees, scopedSnapshot.leaves, view.roster.status)
    : null;

  return {
    snapshot: scopedSnapshot,
    view: { ...view, entries, allEntries: entries, coverage, conflicts, metrics },
    scoped: true,
    scopeLabel: pods[0]?.name || user.podId,
  };
}

export function createCopilotContext({ month, snapshot, view, user }) {
  const scoped = applyScope(snapshot, view || { roster: null, entries: [], allEntries: [], coverage: [], conflicts: [], metrics: null }, user);
  return {
    month,
    user: { id: user.id, role: user.role, podId: user.podId || null, name: user.name },
    snapshot: scoped.snapshot,
    view: scoped.view,
    scoped: scoped.scoped,
    scopeLabel: scoped.scopeLabel,
    citations: [],
  };
}

export async function buildLiveContext(month, user) {
  const [snapshot, view] = await Promise.all([loadSnapshot(), getRosterView(month)]);
  return createCopilotContext({ month, snapshot, view, user });
}

function overviewPayload(context) {
  const metrics = context.view.metrics;
  const hard = hardConflicts(context);
  const pending = context.snapshot.leaves.filter((row) => row.status === "PENDING" && row.startDate.slice(0, 7) <= context.month && row.endDate.slice(0, 7) >= context.month);
  if (!context.view.roster) {
    return {
      month: context.month,
      scope: context.scopeLabel,
      rosterStatus: "NOT_GENERATED",
      pendingLeaves: pending.length,
      note: "No roster exists for this month yet.",
    };
  }
  const byBrand = {};
  for (const conflict of hard) {
    if (!conflict.brandId) continue;
    byBrand[conflict.brandId] ||= { brandId: conflict.brandId, brandName: brandName(context, conflict.brandId), count: 0 };
    byBrand[conflict.brandId].count += 1;
  }
  const topBrands = Object.values(byBrand).sort((a, b) => b.count - a.count).slice(0, 5);
  return {
    month: context.month,
    scope: context.scopeLabel,
    rosterStatus: context.view.roster.status,
    rosterVersion: context.view.roster.version,
    coveragePercent: metrics?.coveragePercent ?? null,
    hardConflicts: metrics?.hardConflicts ?? hard.length,
    softWarnings: metrics?.softWarnings ?? 0,
    pendingLeaves: pending.length,
    publicationBlocked: hard.length > 0,
    topGapBrands: topBrands,
  };
}

function toolOverview(context) {
  remember(context, { type: "roster", id: context.month, label: `Roster ${context.month}`, href: "/roster" });
  return overviewPayload(context);
}

function toolEmployee(context, args) {
  const employee = matchEmployee(args.employee_query, context.snapshot.employees);
  if (!employee) return { error: `No employee matched '${args.employee_query}' in the current scope.` };
  remember(context, employeeCite(employee));
  const pod = context.snapshot.pods.find((row) => row.id === employee.podId);
  const assignments = context.snapshot.assignments
    .filter((row) => row.employeeId === employee.id)
    .map((row) => ({
      brandId: row.brandId,
      brandName: brandName(context, row.brandId),
      process: processName(context, row.processId),
      allocationType: row.allocationType,
    }));
  const leaves = context.snapshot.leaves.filter((row) => row.employeeId === employee.id);
  const payload = {
    id: employee.id,
    code: employee.code,
    name: employee.name,
    pod: pod ? `${pod.name} (${pod.code})` : employee.podId,
    jobTitle: employee.jobTitle,
    isPodLead: employee.isPodLead,
    isFloater: employee.isFloater,
    skills: (employee.skills || []).map((skill) => processName(context, skill.processId || skill)),
    assignments,
    leaves,
  };
  if (args.date) {
    const entry = (context.view.allEntries || []).find((row) => row.employeeId === employee.id && row.date === args.date);
    payload.date = args.date;
    payload.dayStatus = entry?.status || (context.view.roster ? "NO_ENTRY" : "ROSTER_NOT_GENERATED");
    payload.assignedBrand = entry?.assignedBrandId ? brandName(context, entry.assignedBrandId) : null;
  }
  return payload;
}

function toolGaps(context, args) {
  if (!context.view.roster) return { error: "Generate a roster before asking about coverage gaps." };
  const brand = args.brand_query ? matchBrand(args.brand_query, context.snapshot.brands) : null;
  const holiday = context.snapshot.holidays.find((row) => row.date === args.date);
  const gaps = hardConflicts(context).filter((row) => {
    if (row.date !== args.date) return false;
    if (!["UNCOVERED_PROCESS", "INSUFFICIENT_STAFFING", "LEAVE_COVERAGE_VIOLATION"].includes(row.conflictType)) return false;
    if (brand && row.brandId !== brand.id) return false;
    return true;
  });
  for (const gap of gaps.slice(0, 6)) {
    if (gap.brandId) remember(context, { type: "brand", id: gap.brandId, label: brandName(context, gap.brandId), href: "/conflicts" });
  }
  remember(context, { type: "conflict", id: args.date, label: `Gaps on ${args.date}`, href: "/conflicts" });
  return {
    date: args.date,
    holiday: holiday?.name || null,
    gapCount: gaps.length,
    gaps: gaps.slice(0, 12).map((row) => ({
      brand: brandName(context, row.brandId),
      process: processName(context, row.processId),
      conflictType: row.conflictType,
      message: row.message,
      backups: (row.suggestedResolutions || []).slice(0, 3),
    })),
  };
}

function toolBrand(context, args) {
  const brand = matchBrand(args.brand_query, context.snapshot.brands);
  if (!brand) return { error: `No brand matched '${args.brand_query}' in the current scope.` };
  remember(context, brandCite(brand));
  const pod = context.snapshot.pods.find((row) => row.id === brand.podId);
  const rules = context.snapshot.rules
    .filter((row) => row.brandId === brand.id)
    .map((row) => ({
      process: processName(context, row.processId),
      calendarType: row.calendarType,
      minStaffing: row.minStaffing,
    }));
  const staff = context.snapshot.assignments
    .filter((row) => row.brandId === brand.id)
    .map((row) => ({
      employee: employeeName(context, row.employeeId),
      process: processName(context, row.processId),
      allocationType: row.allocationType,
    }));
  const conflicts = hardConflicts(context).filter((row) => row.brandId === brand.id);
  return {
    id: brand.id,
    code: brand.code,
    name: brand.name,
    pod: pod ? `${pod.name} (${pod.code})` : brand.podId,
    rules,
    staff,
    hardConflictCount: conflicts.length,
    hardConflictDates: [...new Set(conflicts.map((row) => row.date))].slice(0, 12),
  };
}

function toolPod(context, args) {
  const pods = args.pod_query ? [matchPod(args.pod_query, context.snapshot.pods)].filter(Boolean) : context.snapshot.pods;
  if (!pods.length) return { error: `No pod matched '${args.pod_query || ""}' in the current scope.` };
  const hard = hardConflicts(context);
  return {
    pods: pods.map((pod) => {
      remember(context, { type: "pod", id: pod.id, label: pod.name, href: "/pods" });
      const brandIds = new Set(context.snapshot.brands.filter((row) => row.podId === pod.id).map((row) => row.id));
      const podConflicts = hard.filter((row) => row.brandId && brandIds.has(row.brandId));
      return {
        id: pod.id,
        code: pod.code,
        name: pod.name,
        members: context.snapshot.employees.filter((row) => row.podId === pod.id).length,
        brands: context.snapshot.brands.filter((row) => row.podId === pod.id).map((row) => row.name),
        hardConflicts: podConflicts.length,
        sharePercent: hard.length ? Math.round((podConflicts.length / hard.length) * 1000) / 10 : 0,
      };
    }),
  };
}

function toolLeaves(context, args) {
  const employee = args.employee_query ? matchEmployee(args.employee_query, context.snapshot.employees) : null;
  if (args.employee_query && !employee) return { error: `No employee matched '${args.employee_query}' in the current scope.` };
  const leaves = context.snapshot.leaves.filter((row) => {
    if (employee && row.employeeId !== employee.id) return false;
    if (args.status && row.status !== args.status) return false;
    return row.startDate.slice(0, 7) <= context.month && row.endDate.slice(0, 7) >= context.month;
  });
  return {
    leaves: leaves.map((leave) => {
      const person = context.snapshot.employees.find((row) => row.id === leave.employeeId);
      if (person) remember(context, employeeCite(person));
      remember(context, { type: "leave", id: leave.id, label: leave.code, href: "/availability" });
      const brands = [...new Set(context.snapshot.assignments.filter((row) => row.employeeId === leave.employeeId && row.allocationType === "PRIMARY").map((row) => brandName(context, row.brandId)))];
      return {
        code: leave.code,
        employee: person ? `${person.name} (${person.code})` : leave.employeeId,
        type: leave.type,
        status: leave.status,
        startDate: leave.startDate,
        endDate: leave.endDate,
        reason: leave.reason,
        primaryBrands: brands,
      };
    }),
  };
}

function toolPublish(context) {
  remember(context, { type: "roster", id: context.month, label: `Approvals ${context.month}`, href: "/approvals" });
  if (!context.view.roster) {
    return { canPublish: false, reason: "No roster has been generated for this month." };
  }
  const hard = hardConflicts(context);
  return {
    rosterStatus: context.view.roster.status,
    hardConflicts: hard.length,
    canPublish: hard.length === 0 && context.view.roster.status === "APPROVED",
    publicationBlockedByHardConflicts: hard.length > 0,
    blockers: hard.slice(0, 8).map((row) => ({
      date: row.date,
      conflictType: row.conflictType,
      brand: row.brandId ? brandName(context, row.brandId) : null,
      process: row.processId ? processName(context, row.processId) : null,
      message: row.message,
      backups: (row.suggestedResolutions || []).slice(0, 2),
    })),
  };
}

export function executeTool(name, args, context) {
  const input = args || {};
  if (name === "get_overview") return toolOverview(context);
  if (name === "get_employee") return toolEmployee(context, input);
  if (name === "get_gaps_on_date") return toolGaps(context, input);
  if (name === "get_brand") return toolBrand(context, input);
  if (name === "get_pod") return toolPod(context, input);
  if (name === "get_leaves") return toolLeaves(context, input);
  if (name === "get_publish_blockers") return toolPublish(context);
  return { error: `Unknown tool '${name}'` };
}

function formatOverview(context) {
  const overview = overviewPayload(context);
  if (!context.view.roster) {
    return `No roster is generated for ${context.month} in ${context.scopeLabel} scope. Pending leave requests: ${overview.pendingLeaves}. Generate the month from the Roster page before coverage questions can be answered.`;
  }
  const lines = [
    `**${context.month} snapshot (${context.scopeLabel})**`,
    `- Coverage: ${overview.coveragePercent}%`,
    `- Hard conflicts: ${overview.hardConflicts} · Soft warnings: ${overview.softWarnings}`,
    `- Pending leave: ${overview.pendingLeaves} · Roster status: ${overview.rosterStatus}`,
    overview.publicationBlocked
      ? "- Publication is blocked until unresolved hard conflicts are cleared."
      : "- No hard conflicts are currently blocking publication.",
  ];
  if (overview.topGapBrands?.length) {
    lines.push("- Brands with the most hard gaps:");
    for (const brand of overview.topGapBrands) lines.push(`  - ${brand.brandName}: ${brand.count}`);
  }
  return lines.join("\n");
}

export function deterministicReply(message, context) {
  const text = String(message || "");
  const q = text.toLowerCase();
  const dates = extractDates(text, context.month);
  const employee = matchEmployee(text, context.snapshot.employees);
  const brand = matchBrand(text, context.snapshot.brands);
  const pod = matchPod(text, context.snapshot.pods);
  const leaveCode = text.toUpperCase().match(/\bLV-\d+\b/)?.[0];

  if (context.user.role === "POD_LEAD" && !context.user.podId) {
    return { reply: "This Pod Lead account has no pod assigned, so Copilot cannot load a roster scope.", citations: [] };
  }

  if (leaveCode || /\b(leave|leaves|comp-?off|pending)\b/.test(q)) {
    const payload = toolLeaves(context, {
      employee_query: employee?.name,
      status: /\bpending\b/.test(q) ? "PENDING" : undefined,
    });
    const rows = leaveCode ? payload.leaves.filter((row) => row.code === leaveCode) : payload.leaves;
    if (!rows.length) {
      return { reply: leaveCode ? `No leave request ${leaveCode} is visible in this scope.` : `No matching leave requests are visible for ${context.month}.`, citations: context.citations };
    }
    const lines = [`**Leave in ${context.month} (${context.scopeLabel})**`];
    for (const row of rows.slice(0, 8)) {
      lines.push(`- **${row.code}** · ${row.employee} · ${row.startDate} to ${row.endDate} · ${row.status}`);
      if (row.primaryBrands.length) lines.push(`  - Primary brands: ${row.primaryBrands.join(", ")}`);
      if (row.status === "PENDING") lines.push("  - Approving this request updates the employee's roster days and recalculates coverage. Copilot cannot approve it; use Availability.");
    }
    return { reply: lines.join("\n"), citations: context.citations };
  }

  if (/publish|publication|blocked/.test(q)) {
    const payload = toolPublish(context);
    if (!context.view.roster) return { reply: payload.reason, citations: context.citations };
    const lines = [
      `**Publication check for ${context.month}**`,
      `- Roster status: ${payload.rosterStatus}`,
      `- Hard conflicts: ${payload.hardConflicts}`,
      payload.publicationBlockedByHardConflicts
        ? "- Publication stays blocked while hard conflicts remain open."
        : "- No hard conflicts are open. Soft warnings do not block publication.",
    ];
    for (const blocker of payload.blockers.slice(0, 5)) {
      lines.push(`- ${blocker.date} · ${blocker.brand || "Roster"} · ${blocker.conflictType}: ${blocker.message}`);
    }
    return { reply: lines.join("\n"), citations: context.citations };
  }

  if (employee) {
    const details = toolEmployee(context, { employee_query: employee.code, date: dates[0] });
    const lines = [`**${details.name} (${details.code})** · ${details.pod} · ${details.jobTitle}`];
    lines.push(`- Skills: ${details.skills.join(", ") || "None recorded"}`);
    if (details.assignments.length) {
      lines.push("- Assignments:");
      for (const row of details.assignments) lines.push(`  - ${row.brandName} · ${row.process} · ${row.allocationType}`);
    } else {
      lines.push("- No brand assignments are recorded.");
    }
    if (details.date) lines.push(`- ${details.date} status: ${details.dayStatus}${details.assignedBrand ? ` · ${details.assignedBrand}` : ""}`);
    if (details.leaves.length) {
      lines.push("- Leave:");
      for (const leave of details.leaves) lines.push(`  - ${leave.code}: ${leave.startDate} to ${leave.endDate} (${leave.status})`);
    }
    if (dates[0] && context.view.roster) {
      const gaps = hardConflicts(context).filter((row) => row.date === dates[0] && (row.suggestedResolutions || []).some((item) => item.employeeId === employee.id));
      if (gaps.length) {
        lines.push(`- Ranked as a backup on ${dates[0]} for:`);
        for (const gap of gaps.slice(0, 4)) lines.push(`  - ${brandName(context, gap.brandId)} · ${processName(context, gap.processId)}`);
      }
    }
    return { reply: lines.join("\n"), citations: context.citations };
  }

  if (dates.length) {
    const lines = [];
    for (const date of dates.slice(0, 3)) {
      const payload = toolGaps(context, { date, brand_query: brand?.name });
      if (payload.error) return { reply: payload.error, citations: context.citations };
      lines.push(`**${date}${payload.holiday ? ` (${payload.holiday})` : ""}**: ${payload.gapCount} hard coverage gap(s).`);
      if (!payload.gaps.length) lines.push("- Operating brand processes in this scope are covered, or no roster gap is recorded.");
      for (const gap of payload.gaps.slice(0, 8)) {
        lines.push(`- **${gap.brand}** · ${gap.process} · ${gap.conflictType}. Backups: ${backupsText(gap.backups)}`);
      }
    }
    return { reply: lines.join("\n"), citations: context.citations };
  }

  if (brand) {
    const details = toolBrand(context, { brand_query: brand.code });
    const lines = [`**${details.name} (${details.code})** · ${details.pod}`, `- Hard conflicts: ${details.hardConflictCount}`];
    for (const rule of details.rules) lines.push(`- ${rule.process}: ${rule.calendarType}, minimum ${rule.minStaffing}`);
    lines.push("- Staff:");
    for (const row of details.staff.slice(0, 8)) lines.push(`  - ${row.employee} · ${row.process} · ${row.allocationType}`);
    if (details.hardConflictDates.length) lines.push(`- Gap dates: ${details.hardConflictDates.join(", ")}`);
    return { reply: lines.join("\n"), citations: context.citations };
  }

  if (!employee && !brand && !pod && !dates.length && (/\b(where is|who is|assigned|employee)\b/.test(q) || text.includes("@"))) {
    return {
      reply: `No employee or brand matched that question in ${context.scopeLabel} scope.`,
      citations: [],
    };
  }

  if (pod || /\b(pod|bottleneck|desk)\b/.test(q)) {
    const payload = toolPod(context, { pod_query: pod?.code });
    const lines = [`**Pod coverage pressure (${context.month})**`];
    for (const row of payload.pods) {
      lines.push(`- **${row.name}**: ${row.hardConflicts} hard conflicts (${row.sharePercent}% of visible gaps) across ${row.brands.length} brand(s), ${row.members} people.`);
    }
    return { reply: lines.join("\n"), citations: context.citations };
  }

  toolOverview(context);
  return { reply: formatOverview(context), citations: context.citations };
}

async function postJson(url, { headers, body, timeoutMs }) {
  const response = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) return null;
  return response.json();
}

async function runGemini(context, message, history) {
  const key = (process.env.GEMINI_API_KEY || "").trim();
  if (!key) return null;
  const model = (process.env.GEMINI_MODEL || "gemini-2.5-flash").trim();
  const overview = JSON.stringify(overviewPayload(context));
  const contents = history.slice(-6).map((item) => ({
    role: item.role === "assistant" ? "model" : "user",
    parts: [{ text: item.content }],
  }));
  contents.push({ role: "user", parts: [{ text: message }] });

  for (let round = 0; round < 4; round += 1) {
    const data = await postJson(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`,
      {
        headers: { "Content-Type": "application/json" },
        timeoutMs: 8000,
        body: {
          systemInstruction: { parts: [{ text: `${SYSTEM_PROMPT}\nACTIVE_MONTH: ${context.month}\nSCOPE: ${context.scopeLabel}\nOVERVIEW: ${overview}` }] },
          contents,
          tools: [{ functionDeclarations: TOOL_DECLARATIONS }],
          generationConfig: { temperature: 0.1, maxOutputTokens: 700 },
        },
      },
    );
    const parts = data?.candidates?.[0]?.content?.parts || [];
    if (!parts.length) return null;
    const calls = parts.filter((part) => part.functionCall).map((part) => part.functionCall);
    if (!calls.length) {
      const reply = parts.map((part) => part.text || "").join("\n").trim();
      return reply ? { reply, provider: `Gemini (${model})` } : null;
    }
    contents.push({ role: "model", parts });
    contents.push({
      role: "user",
      parts: calls.map((call) => ({
        functionResponse: {
          name: call.name,
          response: { result: executeTool(call.name, call.args || {}, context) },
        },
      })),
    });
  }
  return null;
}

async function runOpenRouter(context, message, history) {
  const key = (process.env.OPENROUTER_API_KEY || "").trim();
  if (!key) return null;
  const model = (process.env.OPENROUTER_MODEL || "google/gemini-2.5-flash").trim();
  const overview = JSON.stringify(overviewPayload(context));
  const messages = [
    { role: "system", content: `${SYSTEM_PROMPT}\nACTIVE_MONTH: ${context.month}\nSCOPE: ${context.scopeLabel}\nOVERVIEW: ${overview}` },
    ...history.slice(-6).map((item) => ({ role: item.role, content: item.content })),
    { role: "user", content: message },
  ];

  for (let round = 0; round < 4; round += 1) {
    const data = await postJson("https://openrouter.ai/api/v1/chat/completions", {
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      timeoutMs: 8000,
      body: { model, messages, tools: OPENAI_TOOLS, temperature: 0.1, max_tokens: 700 },
    });
    const replyMessage = data?.choices?.[0]?.message;
    if (!replyMessage) return null;
    const calls = replyMessage.tool_calls || [];
    if (!calls.length) {
      const reply = String(replyMessage.content || "").trim();
      return reply ? { reply, provider: `OpenRouter (${model})` } : null;
    }
    messages.push(replyMessage);
    for (const call of calls) {
      let args = {};
      try {
        args = JSON.parse(call.function?.arguments || "{}");
      } catch {
        args = {};
      }
      messages.push({
        role: "tool",
        tool_call_id: call.id || call.function?.name,
        content: JSON.stringify(executeTool(call.function?.name, args, context)),
      });
    }
  }
  return null;
}

async function withTimeout(promise, timeoutMs) {
  let timer;
  try {
    return await Promise.race([
      promise,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("timeout")), timeoutMs);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

export async function answerCopilotChat({ month, message, history = [], user }) {
  const context = await buildLiveContext(month, user);
  let aiResult = null;
  try {
    aiResult = await withTimeout(runGemini(context, message, history), 10000);
  } catch {
    aiResult = null;
  }
  if (!aiResult) {
    try {
      aiResult = await withTimeout(runOpenRouter(context, message, history), 10000);
    } catch {
      aiResult = null;
    }
  }

  if (aiResult?.reply) {
    return {
      month,
      reply: aiResult.reply,
      source: "ai",
      provider: aiResult.provider,
      citations: context.citations,
      scope: { role: user.role, label: context.scopeLabel },
    };
  }

  context.citations = [];
  const fallback = deterministicReply(message, context);
  return {
    month,
    reply: fallback.reply,
    source: "deterministic_fallback",
    provider: "Deterministic Engine",
    citations: fallback.citations,
    scope: { role: user.role, label: context.scopeLabel },
  };
}
