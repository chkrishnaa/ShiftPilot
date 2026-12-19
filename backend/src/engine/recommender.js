function skillSet(employee) {
  return new Set((employee.skills || []).map((skill) => skill.processId || skill));
}

function isAvailable(status) {
  return status === "WORKING" || status === "BACKUP_COVERAGE";
}

export function recommendBackups({
  brand,
  processId,
  date,
  employees,
  statuses,
  assignments,
  alreadyCovering,
}) {
  const covering = new Set(alreadyCovering || []);
  const primaryIds = new Set(
    assignments
      .filter((row) => row.brandId === brand.id && row.processId === processId && row.allocationType === "PRIMARY")
      .map((row) => row.employeeId),
  );
  const configuredBackups = new Set(
    assignments
      .filter((row) => row.brandId === brand.id && row.processId === processId && row.allocationType === "BACKUP")
      .map((row) => row.employeeId),
  );

  const ranked = [];

  for (const employee of employees) {
    if (employee.employmentStatus !== "ACTIVE") continue;
    if (employee.isPodLead) continue;
    if (primaryIds.has(employee.id) || covering.has(employee.id)) continue;
    if (!isAvailable(statuses[employee.id])) continue;
    if (!skillSet(employee).has(processId)) continue;

    let score = 20;
    let tier = "SKILLED_ASSOCIATE";
    let reason = `${employee.name} is working and trained on this process.`;

    if (configuredBackups.has(employee.id)) {
      score = 120;
      tier = "CONFIGURED_BACKUP";
      reason = `${employee.name} is the configured backup for this brand process.`;
    } else if (employee.isFloater && employee.podId === brand.podId) {
      score = 100;
      tier = "SAME_POD_FLOATER";
      reason = `${employee.name} is a same-pod floater available on ${date}.`;
    } else if (employee.podId === brand.podId) {
      score = 80;
      tier = "SAME_POD_ASSOCIATE";
      reason = `${employee.name} is a same-pod associate with the required skill.`;
    } else if (employee.isFloater) {
      score = 60;
      tier = "CROSS_POD_FLOATER";
      reason = `${employee.name} is a cross-pod floater trained on this process.`;
    }

    ranked.push({
      employeeId: employee.id,
      employeeCode: employee.code,
      name: employee.name,
      score,
      tier,
      reason,
    });
  }

  const lead = employees.find((employee) => employee.isPodLead && employee.podId === brand.podId);
  if (lead && isAvailable(statuses[lead.id] || "WORKING")) {
    ranked.push({
      employeeId: lead.id,
      employeeCode: lead.code,
      name: lead.name,
      score: 40,
      tier: "POD_LEAD_ESCALATION",
      reason: `${lead.name} can cover as pod-lead escalation if no associate is free.`,
    });
  }

  return ranked
    .sort((a, b) => b.score - a.score || a.employeeCode.localeCompare(b.employeeCode))
    .slice(0, 4);
}
