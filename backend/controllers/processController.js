const prisma = require("../config/db");
const { asyncHandler } = require("../middleware/errorHandler");
const { logAudit } = require("../utils/audit");

// Helper to map populated fields for frontend
const mapProcessForFrontend = (process) => {
  const mapped = {
    ...process,
    _id: process.id,
    project: process.project ? { ...process.project, _id: process.project.id } : process.projectId,
  };

  return mapped;
};

// @desc    Get all processes for a project
// @route   GET /api/processes?project=:projectId
// @access  Private
const getProcesses = asyncHandler(async (req, res) => {
  const { project } = req.query;
  const userId = req.user._id || req.user.id;

  if (!project) {
    return res.status(400).json({ success: false, message: "Project ID is required." });
  }

  // Check if user has access to the project
  const projectRecord = await prisma.project.findUnique({
    where: { id: project },
    select: {
      id: true,
      assignedPEs: { select: { id: true } },
    },
  });

  if (!projectRecord) {
    return res.status(404).json({ success: false, message: "Project not found." });
  }

  const processesQuery = await prisma.process.findMany({
    where: { projectId: project },
    include: {
      project: { select: { id: true, name: true, color: true } },
      _count: {
        select: { tasks: true }
      }
    },
    orderBy: { createdAt: "asc" },
  });

  const processes = processesQuery.map((process) => {
    const p = mapProcessForFrontend(process);
    delete p._count;
    return p;
  });

  res.status(200).json({ success: true, count: processes.length, processes });
});

// @desc    Get single process
// @route   GET /api/processes/:id
// @access  Private
const getProcess = asyncHandler(async (req, res) => {
  const processQuery = await prisma.process.findUnique({
    where: { id: req.params.id },
    include: {
      project: { select: { id: true, name: true, color: true } },
    },
  });

  if (!processQuery) {
    return res.status(404).json({ success: false, message: "Process not found." });
  }

  res.status(200).json({ success: true, process: mapProcessForFrontend(processQuery) });
});

// @desc    Create process
// @route   POST /api/processes
// @access  Admin
const createProcess = asyncHandler(async (req, res) => {
  const userId = req.user._id || req.user.id;
  const { name, description, projectId, status, color } = req.body;

  if (!name || !projectId) {
    return res.status(400).json({ success: false, message: "Process name and project are required." });
  }

  // Check if project exists and user has access
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { id: true, createdById: true },
  });

  if (!project) {
    return res.status(404).json({ success: false, message: "Project not found." });
  }

  if (req.user.role === "team_member" && project.createdById !== userId) {
    return res.status(403).json({ success: false, message: "Not authorized to create processes for this project." });
  }

  const processData = {
    name,
    description,
    status: status || "active",
    color: color || "#6366f1",
    projectId,
  };

  const processQuery = await prisma.process.create({
    data: processData,
    include: {
      project: { select: { id: true, name: true, color: true } },
    },
  });

  const createdProcess = await prisma.process.findUnique({ where: { id: processQuery.id } });
  await logAudit({
    entityType: "process",
    entityId: processQuery.id,
    action: "create",
    beforeData: null,
    afterData: createdProcess,
    userId,
  });

  res.status(201).json({ success: true, process: mapProcessForFrontend(processQuery) });
});

// @desc    Update process
// @route   PUT /api/processes/:id
// @access  Admin
const updateProcess = asyncHandler(async (req, res) => {
  const userId = req.user._id || req.user.id;
  const existing = await prisma.process.findUnique({ where: { id: req.params.id } });
  if (!existing) {
    return res.status(404).json({ success: false, message: "Process not found." });
  }

  const { ...restData } = req.body;
  const updateData = { ...restData };

  const processQuery = await prisma.process.update({
    where: { id: req.params.id },
    data: updateData,
    include: {
      project: { select: { id: true, name: true, color: true } },
    },
  });

  const updatedProcess = await prisma.process.findUnique({ where: { id: req.params.id } });
  await logAudit({
    entityType: "process",
    entityId: req.params.id,
    action: "update",
    beforeData: existing,
    afterData: updatedProcess,
    userId,
  });

  res.status(200).json({ success: true, process: mapProcessForFrontend(processQuery) });
});

// @desc    Delete process
// @route   DELETE /api/processes/:id
// @access  Admin
const deleteProcess = asyncHandler(async (req, res) => {
  const userId = req.user._id || req.user.id;
  const existing = await prisma.process.findUnique({
    where: { id: req.params.id },
    include: { tasks: { select: { id: true } } }
  });

  if (!existing) {
    return res.status(404).json({ success: false, message: "Process not found." });
  }

  if (existing.tasks.length > 0) {
    return res.status(400).json({ success: false, message: "Cannot delete process with existing tasks. Move tasks to another process first." });
  }

  await prisma.process.delete({ where: { id: req.params.id } });

  await logAudit({
    entityType: "process",
    entityId: req.params.id,
    action: "delete",
    beforeData: existing,
    afterData: null,
    userId,
  });

  res.status(200).json({ success: true, message: "Process deleted successfully." });
});

module.exports = {
  getProcesses,
  getProcess,
  createProcess,
  updateProcess,
  deleteProcess,
};
