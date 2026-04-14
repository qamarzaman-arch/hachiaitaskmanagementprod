const prisma = require("../config/db");
const { asyncHandler } = require("../middleware/errorHandler");
const { logAudit } = require("../utils/audit");

// Helper map to frontend spec
const mapTaskForFrontend = (task) => {
  // Spill over: days past actualDueDate (or dueDate) for incomplete tasks
  let spillOverDays = 0;
  const targetDate = task.actualDueDate || task.dueDate;
  if (targetDate && task.status !== 'completed') {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const due = new Date(targetDate);
    due.setHours(0, 0, 0, 0);
    spillOverDays = Math.max(0, Math.ceil((today - due) / (1000 * 60 * 60 * 24)));
  }

  return {
    id: task.id,
    _id: task.id,
    title: task.title,
    description: task.description || '',
    status: task.status,
    priority: task.priority,
    dueDate: task.dueDate,
    actualDueDate: task.actualDueDate,
    taskType: task.taskType,
    projectId: task.projectId,
    projectPhase: task.projectPhase,
    activityType: task.activityType,
    latestComment: task.latestComment,
    clientName: task.clientName,
    ownerOfProject: task.ownerOfProject,
    startDate: task.startDate,
    estimatedTime: task.estimatedTime,
    actualTime: task.actualTime,
    completionPercent: task.completionPercent,
    dueDateChangeCount: task.dueDateChangeCount || 0,
    spillOverDays,
    project: task.project ? {
      id: task.project.id,
      _id: task.project.id,
      name: task.project.name,
      color: task.project.color
    } : null,
    process: task.processRelation ? {
      id: task.processRelation.id,
      _id: task.processRelation.id,
      name: task.processRelation.name,
      project: task.processRelation.project ? {
        id: task.processRelation.project.id,
        _id: task.processRelation.project.id,
        name: task.processRelation.project.name
      } : null
    } : null,
    assignedTo: task.assignedTo ? {
      id: task.assignedTo.id,
      _id: task.assignedTo.id,
      name: task.assignedTo.name,
      email: task.assignedTo.email
    } : null,
    position: task.position,
    createdAt: task.createdAt,
    updatedAt: task.updatedAt,
    supportLogsCount: task._count?.supportLogs || 0
  };
};

const buildTaskWhere = (query, user) => {
  const where = {
    projectId: query.projectId,
    ...(query.status && { status: query.status }),
    ...(query.priority && { priority: query.priority }),
    ...(query.taskType && { taskType: query.taskType }),
    ...(query.search && {
      OR: [
        { title: { contains: query.search, mode: 'insensitive' } },
        { description: { contains: query.search, mode: 'insensitive' } }
      ]
    })
  };

  return where;
};

const getTaskIncludes = () => ({
  project: true,
  assignedTo: true,
  processRelation: {
    include: { project: true }
  },
  _count: {
    select: { supportLogs: true }
  }
});

// @desc    Get all tasks
// @route   GET /api/tasks
// @access  Private
const getTasks = asyncHandler(async (req, res) => {
  const { page = 1, limit = 10, ...query } = req.query;
  const skip = (page - 1) * limit;

  const where = buildTaskWhere(query, req.user);
  const [tasks, total] = await Promise.all([
    prisma.task.findMany({
      where,
      include: getTaskIncludes(),
      orderBy: [{ position: 'asc' }, { createdAt: 'desc' }],
      skip: parseInt(skip),
      take: parseInt(limit)
    }),
    prisma.task.count({ where })
  ]);

  res.status(200).json({
    success: true,
    tasks: tasks.map(mapTaskForFrontend),
    pagination: {
      page: parseInt(page),
      limit: parseInt(limit),
      total,
      pages: Math.ceil(total / limit)
    }
  });
});

// @desc Ascending sort options
// @route   GET /api/tasks/project/:projectId
// @access  Private
const getTasksByProject = asyncHandler(async (req, res) => {
  const { projectId } = req.params;
  const { page = 1, limit = 10 } = req.query;

  const skip = (page - 1) * limit;
  const where = { projectId };

  const [tasks, total] = await Promise.all([
    prisma.task.findMany({
      where,
      include: getTaskIncludes(),
      orderBy: { position: 'asc' },
      skip: parseInt(skip),
      take: parseInt(limit)
    }),
    prisma.task.count({ where })
  ]);

  res.status(200).json({
    success: true,
    tasks: tasks.map(mapTaskForFrontend),
    pagination: {
      page: parseInt(page),
      limit: parseInt(limit),
      total,
      pages: Math.ceil(total / limit)
    }
  });
});

// @desc    Get single task
// @route   GET /api/tasks/:id
// @access  Private
const getTask = asyncHandler(async (req, res) => {
  const task = await prisma.task.findUnique({
    where: { id: req.params.id },
    include: getTaskIncludes()
  });

  if (!task) {
    return res.status(404).json({
      success: false,
      message: 'Task not found'
    });
  }

  res.status(200).json({
    success: true,
    task: mapTaskForFrontend(task)
  });
});

// @desc    Create new task
// @route   POST /api/tasks
// @access  Private
const createTask = asyncHandler(async (req, res) => {
  const b = req.body;
  // Accept both "project"/"projectId" and "assignedTo"/"assignedToId" from frontend
  const projectId  = b.projectId  || b.project;
  const assignedToId = b.assignedToId || b.assignedTo;
  const processId = b.processId || b.process;
  const { title, description, status = 'pending', priority = 'medium',
          taskType, dueDate, startDate, estimatedTime, actualTime,
          completionPercent, latestComment, clientName, ownerOfProject,
          activityType, projectPhase } = b;

  if (!projectId || !title) {
    return res.status(400).json({
      success: false,
      message: 'Project ID and title are required'
    });
  }

  const taskData = {
    title,
    description,
    status,
    priority,
    taskType,
    projectId,
    ...(processId && { processId }),
    assignedToId: assignedToId || req.user.id,
    createdById: req.user.id,
    position: 0,
    ...(dueDate      && { dueDate: new Date(dueDate), actualDueDate: new Date(dueDate) }),
    ...(startDate    && { startDate: new Date(startDate) }),
    ...(estimatedTime !== undefined && estimatedTime !== '' && { estimatedTime: Number(estimatedTime) }),
    ...(actualTime   !== undefined && actualTime !== ''    && { actualTime: Number(actualTime) }),
    ...(completionPercent !== undefined && completionPercent !== '' && { completionPercent: Number(completionPercent) }),
    ...(latestComment  && { latestComment }),
    ...(clientName     && { clientName }),
    ...(ownerOfProject && { ownerOfProject }),
    ...(activityType   && { activityType }),
    ...(projectPhase   && { projectPhase }),
  };

  const task = await prisma.task.create({
    data: taskData,
    include: getTaskIncludes()
  });

  await logAudit(req.user.id, 'CREATE_TASK', { taskId: task.id, projectId });

  res.status(201).json({
    success: true,
    task: mapTaskForFrontend(task)
  });
});

// @desc    Update task
// @route   PUT /api/tasks/:id
// @access  Private
const UPDATABLE_TASK_FIELDS = [
  'title', 'description', 'taskType', 'priority', 'status',
  'completionPercent', 'latestComment', 'clientName', 'ownerOfProject',
  'activityType', 'projectPhase', 'startDate', 'dueDate',
  'completedAt', 'estimatedTime', 'actualTime', 'timerActive',
  'timerStartedAt', 'position', 'assignedToId', 'processId'
  // 'actualDueDate' intentionally excluded — it is the original due date, set only at creation
];

const updateTask = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const body = { ...req.body };

  // Accept both "assignedTo" and "assignedToId" from frontend
  if ('assignedTo' in body && !('assignedToId' in body)) {
    body.assignedToId = body.assignedTo;
    delete body.assignedTo;
  }
  if ('process' in body && !('processId' in body)) {
    body.processId = body.process || null;
    delete body.process;
  }

  // Only pass fields that exist on the Task model
  const updates = Object.fromEntries(
    Object.entries(body).filter(([key]) => UPDATABLE_TASK_FIELDS.includes(key))
  );

  // Convert date-only strings (YYYY-MM-DD) to full ISO DateTime for Prisma
  const DATE_FIELDS = ['startDate', 'dueDate', 'completedAt', 'timerStartedAt'];
  DATE_FIELDS.forEach((field) => {
    if (updates[field] !== undefined && updates[field] !== null && updates[field] !== '') {
      updates[field] = new Date(updates[field]);
    } else if (updates[field] === '' || updates[field] === null) {
      updates[field] = null;
    }
  });

  const task = await prisma.task.findUnique({ where: { id } });
  if (!task) {
    return res.status(404).json({
      success: false,
      message: 'Task not found'
    });
  }

  // Track how many times dueDate has been changed
  if (updates.dueDate) {
    const newDate = new Date(updates.dueDate).toDateString();
    const oldDate = task.dueDate ? new Date(task.dueDate).toDateString() : null;
    if (oldDate && newDate !== oldDate) {
      updates.dueDateChangeCount = (task.dueDateChangeCount || 0) + 1;
    }
  }

  const updatedTask = await prisma.task.update({
    where: { id },
    data: updates,
    include: getTaskIncludes()
  });

  await logAudit(req.user.id, 'UPDATE_TASK', { taskId: id });

  res.status(200).json({
    success: true,
    task: mapTaskForFrontend(updatedTask)
  });
});

// @desc    Delete task
// @route   DELETE /api/tasks/:id
// @access  Private
const deleteTask = asyncHandler(async (req, res) => {
  const { id } = req.params;

  await prisma.$transaction(async (tx) => {
    await tx.supportLog.deleteMany({ where: { taskId: id } });
    await tx.task.delete({ where: { id } });
  });

  await logAudit(req.user.id, 'DELETE_TASK', { taskId: id });

  res.status(200).json({
    success: true,
    message: 'Task deleted successfully'
  });
});

// @desc    Start task timer
// @route   POST /api/tasks/:id/start-timer
// @access  Private
const startTimer = asyncHandler(async (req, res) => {
  const { id } = req.params;
  
  // Implementation for starting timer
  // Update task status or create time entry
  
  res.status(200).json({
    success: true,
    message: 'Timer started'
  });
});

// @desc    Stop task timer
// @route   POST /api/tasks/:id/stop-timer
// @access  Private
const stopTimer = asyncHandler(async (req, res) => {
  const { id } = req.params;
  
  // Implementation for stopping timer
  // Update time tracked
  
  res.status(200).json({
    success: true,
    message: 'Timer stopped'
  });
});

// @desc    Reorder tasks
// @route   PUT /api/tasks/reorder
// @access  Private
const reorderTasks = asyncHandler(async (req, res) => {
  const { tasks } = req.body; // tasks: [{id|_id, position, status}]

  if (!Array.isArray(tasks) || tasks.length === 0) {
    return res.status(400).json({
      success: false,
      message: 'Tasks array is required'
    });
  }

  const normalizedTasks = tasks.map((task) => ({
    id: task.id || task._id,
    position: Number(task.position) || 0,
    ...(task.status && { status: task.status })
  }));

  if (normalizedTasks.some((task) => !task.id)) {
    return res.status(400).json({
      success: false,
      message: 'Each reordered task must include an id or _id'
    });
  }

  await prisma.$transaction(
    normalizedTasks.map(({ id, position, status }) =>
      prisma.task.update({
        where: { id },
        data: {
          position,
          ...(status && { status })
        }
      })
    )
  );

  res.status(200).json({
    success: true,
    message: 'Tasks reordered successfully'
  });
});

module.exports = {
  getTasks,
  getTasksByProject,
  getTask,
  createTask,
  updateTask,
  deleteTask,
  startTimer,
  stopTimer,
  reorderTasks
};
