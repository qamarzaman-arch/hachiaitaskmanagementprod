const prisma = require("../config/db");
const { asyncHandler } = require("../middleware/errorHandler");

const DATE_FIELDS = {
  task: ["startDate", "dueDate", "completedAt", "timerStartedAt", "createdAt", "updatedAt"],
  project: ["startDate", "endDate", "createdAt", "updatedAt"],
  support_log: ["date", "resolvedAt", "createdAt", "updatedAt"],
  user: ["lastLogin", "createdAt", "updatedAt"],
};

const normalizeDates = (data, dateFields) => {
  if (!data) return data;
  const next = { ...data };
  dateFields.forEach((field) => {
    if (next[field]) {
      const parsed = new Date(next[field]);
      if (!Number.isNaN(parsed.getTime())) next[field] = parsed;
    }
  });
  return next;
};

const stripImmutable = (data) => {
  if (!data) return data;
  const { id, createdAt, updatedAt, ...rest } = data;
  return rest;
};

const ENTITY_HANDLERS = {
  task: {
    delete: (id) => prisma.task.delete({ where: { id } }),
    update: (id, data) => prisma.task.update({ where: { id }, data }),
    create: (data) => prisma.task.create({ data }),
    dateFields: DATE_FIELDS.task,
  },
  project: {
    delete: (id) => prisma.project.delete({ where: { id } }),
    update: (id, data) => prisma.project.update({ where: { id }, data }),
    create: (data) => prisma.project.create({ data }),
    dateFields: DATE_FIELDS.project,
  },
  support_log: {
    delete: (id) => prisma.supportLog.delete({ where: { id } }),
    update: (id, data) => prisma.supportLog.update({ where: { id }, data }),
    create: (data) => prisma.supportLog.create({ data }),
    dateFields: DATE_FIELDS.support_log,
  },
  user: {
    delete: (id) => prisma.user.delete({ where: { id } }),
    update: (id, data) => prisma.user.update({ where: { id }, data }),
    create: (data) => prisma.user.create({ data }),
    dateFields: DATE_FIELDS.user,
  },
};

// @desc    Get audit logs
// @route   GET /api/audit-logs
// @access  Private
const getAuditLogs = asyncHandler(async (req, res) => {
  const { entityType, action, search } = req.query;

  const where = {};
  if (entityType) where.entityType = entityType;
  if (action) where.action = action;

  const logsQuery = await prisma.auditLog.findMany({
    where,
    include: {
      createdBy: { select: { id: true, name: true, email: true } },
      undoneBy: { select: { id: true, name: true, email: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 300,
  });

  const logs = logsQuery
    .map((log) => ({
      ...log,
      _id: log.id,
      createdBy: log.createdBy ? { ...log.createdBy, _id: log.createdBy.id } : null,
      undoneBy: log.undoneBy ? { ...log.undoneBy, _id: log.undoneBy.id } : null,
    }))
    .filter((log) => {
      if (!search) return true;
      const query = search.toLowerCase();
      const actor = log.createdBy?.name || "";
      return (
        String(log.entityType || "").toLowerCase().includes(query) ||
        String(log.action || "").toLowerCase().includes(query) ||
        String(log.entityId || "").toLowerCase().includes(query) ||
        actor.toLowerCase().includes(query)
      );
    });

  res.status(200).json({ success: true, count: logs.length, logs });
});

// @desc    Undo an audit log entry
// @route   POST /api/audit-logs/:id/undo
// @access  Admin
const undoAuditLog = asyncHandler(async (req, res) => {
  const log = await prisma.auditLog.findUnique({ where: { id: req.params.id } });
  if (!log) return res.status(404).json({ success: false, message: "Audit log not found." });
  if (log.undoneAt) return res.status(400).json({ success: false, message: "This change was already undone." });

  const handler = ENTITY_HANDLERS[log.entityType];
  if (!handler) return res.status(400).json({ success: false, message: "Unsupported entity type." });

  if (log.action === "create") {
    await handler.delete(log.entityId);
  } else if (log.action === "update") {
    if (!log.beforeData) {
      return res.status(400).json({ success: false, message: "No before snapshot to restore." });
    }
    const updateData = stripImmutable(normalizeDates(log.beforeData, handler.dateFields));
    await handler.update(log.entityId, updateData);
  } else if (log.action === "delete") {
    if (!log.beforeData) {
      return res.status(400).json({ success: false, message: "No snapshot to restore." });
    }
    const createData = normalizeDates({ ...log.beforeData }, handler.dateFields);
    delete createData.updatedAt;
    await handler.create(createData);
  } else {
    return res.status(400).json({ success: false, message: "Unsupported action." });
  }

  const userId = req.user._id || req.user.id;
  await prisma.auditLog.update({
    where: { id: log.id },
    data: { undoneAt: new Date(), undoneById: userId },
  });

  res.status(200).json({ success: true, message: "Change undone successfully." });
});

module.exports = { getAuditLogs, undoAuditLog };
