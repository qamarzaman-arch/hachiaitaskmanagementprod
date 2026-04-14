const prisma = require("../config/db");
const { asyncHandler } = require("../middleware/errorHandler");
const { logAudit } = require("../utils/audit");

// Helper to map Mongoose populated fields for frontend
const mapLogForFrontend = (log) => ({
  ...log,
  _id: log.id,
  project: log.project ? { ...log.project, _id: log.project.id } : log.projectId,
  pe: log.pe ? { ...log.pe, _id: log.pe.id } : log.peId,
  createdBy: log.createdBy ? { ...log.createdBy, _id: log.createdBy.id } : log.createdById,
});

// @desc    Get all support logs
// @route   GET /api/support-logs
// @access  Private
const getSupportLogs = asyncHandler(async (req, res) => {
  const { project, pe, issueType, status, startDate, endDate } = req.query;
  const userId = req.user._id || req.user.id;

  let where = {};

  if (req.user.role === "team_member") where.peId = userId;
  else if (pe) where.peId = pe;

  if (project) where.projectId = project;
  if (issueType) where.issueType = issueType;
  if (status) where.status = status;

  if (startDate || endDate) {
    where.date = {};
    if (startDate) where.date.gte = new Date(startDate);
    if (endDate) where.date.lte = new Date(endDate);
  }

  const logsQuery = await prisma.supportLog.findMany({
    where,
    include: {
      project: { select: { id: true, name: true, color: true } },
      pe: { select: { id: true, name: true, email: true } },
      createdBy: { select: { id: true, name: true, email: true } },
    },
    orderBy: { date: "desc" },
  });

  const logs = logsQuery.map(mapLogForFrontend);

  res.status(200).json({ success: true, count: logs.length, logs });
});

// @desc    Get single support log
// @route   GET /api/support-logs/:id
// @access  Private
const getSupportLog = asyncHandler(async (req, res) => {
  const logQuery = await prisma.supportLog.findUnique({
    where: { id: req.params.id },
    include: {
      project: { select: { id: true, name: true } },
      pe: { select: { id: true, name: true, email: true } },
      createdBy: { select: { id: true, name: true, email: true } },
    },
  });

  if (!logQuery) {
    return res.status(404).json({ success: false, message: "Support log not found." });
  }

  res.status(200).json({ success: true, log: mapLogForFrontend(logQuery) });
});

// @desc    Create support log
// @route   POST /api/support-logs
// @access  Private
const createSupportLog = asyncHandler(async (req, res) => {
  const userId = req.user._id || req.user.id;
  
  const { project, pe, issueType, description, resolution, timeSpent, date, status } = req.body;

  let assignedPeId = req.user.role === "team_member" ? userId : pe;

  const logQuery = await prisma.supportLog.create({
    data: {
      projectId: project,
      peId: assignedPeId,
      createdById: userId,
      issueType,
      description,
      resolution,
      timeSpent: timeSpent ? Number(timeSpent) : 0,
      date: date ? new Date(date) : undefined,
      status: status || "open"
    },
    include: {
      project: { select: { id: true, name: true, color: true } },
      pe: { select: { id: true, name: true, email: true } },
      createdBy: { select: { id: true, name: true, email: true } },
    },
  });

  const createdLog = await prisma.supportLog.findUnique({ where: { id: logQuery.id } });
  await logAudit({
    entityType: "support_log",
    entityId: logQuery.id,
    action: "create",
    beforeData: null,
    afterData: createdLog,
    userId,
  });

  res.status(201).json({ success: true, log: mapLogForFrontend(logQuery) });
});

// @desc    Update support log
// @route   PUT /api/support-logs/:id
// @access  Private
const updateSupportLog = asyncHandler(async (req, res) => {
  const userId = req.user._id || req.user.id;
  const existing = await prisma.supportLog.findUnique({ where: { id: req.params.id } });
  if (!existing) {
    return res.status(404).json({ success: false, message: "Support log not found." });
  }
  const { project, pe, ...restData } = req.body;
  
  let updateData = { ...restData };
  if (project) updateData.projectId = project;
  if (pe) updateData.peId = pe;
  if (restData.date) {
    const parsedDate = new Date(restData.date);
    if (!Number.isNaN(parsedDate.getTime())) {
      updateData.date = parsedDate;
    }
  }
  
  if (restData.status === "resolved") {
      updateData.resolvedAt = new Date();
  }
  if (restData.status && restData.status !== "resolved") {
      updateData.resolvedAt = null;
  }

  try {
    const logQuery = await prisma.supportLog.update({
      where: { id: req.params.id },
      data: updateData,
      include: {
        project: { select: { id: true, name: true, color: true } },
        pe: { select: { id: true, name: true, email: true } },
        createdBy: { select: { id: true, name: true, email: true } },
      },
    });

    const updatedLog = await prisma.supportLog.findUnique({ where: { id: req.params.id } });
    await logAudit({
      entityType: "support_log",
      entityId: req.params.id,
      action: "update",
      beforeData: existing,
      afterData: updatedLog,
      userId,
    });

    res.status(200).json({ success: true, log: mapLogForFrontend(logQuery) });
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ success: false, message: "Support log not found." });
    }
    throw error;
  }
});

// @desc    Delete support log
// @route   DELETE /api/support-logs/:id
// @access  Admin
const deleteSupportLog = asyncHandler(async (req, res) => {
  const userId = req.user._id || req.user.id;
  try {
    const existing = await prisma.supportLog.findUnique({ where: { id: req.params.id } });
    await prisma.supportLog.delete({
      where: { id: req.params.id }
    });
    if (existing) {
      await logAudit({
        entityType: "support_log",
        entityId: req.params.id,
        action: "delete",
        beforeData: existing,
        afterData: null,
        userId,
      });
    }
    res.status(200).json({ success: true, message: "Support log deleted." });
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ success: false, message: "Support log not found." });
    }
    throw error;
  }
});

module.exports = {
  getSupportLogs,
  getSupportLog,
  createSupportLog,
  updateSupportLog,
  deleteSupportLog,
};
