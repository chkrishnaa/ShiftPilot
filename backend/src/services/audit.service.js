import { prisma } from "../db/prisma.js";

export async function writeAudit({ userId, action, entityType, entityId, payload }) {
  await prisma.auditLog.create({
    data: {
      userId: userId || null,
      action,
      entityType,
      entityId: entityId || null,
      payload: payload || {},
    },
  });
}
