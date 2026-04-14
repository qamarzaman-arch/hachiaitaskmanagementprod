const prisma = require("../config/db");

const logAudit = async ({ entityType, entityId, action, beforeData, afterData, userId }) => {
  if (!entityType || !entityId || !action || !userId) return null;
  if (!prisma.auditLog || !prisma.auditLog.create) return null;
  try {
    return await prisma.auditLog.create({
      data: {
        entityType,
        entityId,
        action,
        beforeData: beforeData ?? null,
        afterData: afterData ?? null,
        createdById: userId,
      },
    });
  } catch (error) {
    if (error?.code === "P2021") return null;
    throw error;
  }
};

module.exports = { logAudit };
