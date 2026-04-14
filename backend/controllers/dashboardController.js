const prisma = require("../config/db");
const { asyncHandler } = require("../middleware/errorHandler");

// @desc    Get dashboard summary
// @route   GET /api/dashboard
// @access  Private
const getDashboard = asyncHandler(async (req, res) => {
  const isAdmin = ["manager", "lead"].includes(req.user.role);
  const userId = req.user._id || req.user.id;

  // Build base filters
  const taskFilter = isAdmin ? {} : { assignedToId: userId };
  const projectFilter = isAdmin ? {} : { assignedPEs: { some: { id: userId } } };

  const [
    totalTasks,
    tasksByStatus,
    tasksByPriority,
    totalProjects,
    projectsByStatus,
    totalSupportLogs,
    recentTasksDB
  ] = await Promise.all([
    prisma.task.count({ where: taskFilter }),

    prisma.task.groupBy({
      by: ['status'],
      where: taskFilter,
      _count: { status: true },
    }),

    prisma.task.groupBy({
      by: ['priority'],
      where: taskFilter,
      _count: { priority: true },
    }),

    prisma.project.count({ where: projectFilter }),

    prisma.project.groupBy({
      by: ['status'],
      where: projectFilter,
      _count: { status: true },
    }),

    prisma.supportLog.count({ where: isAdmin ? {} : { peId: userId } }),

    prisma.task.findMany({
      where: taskFilter,
      include: {
        project: { select: { id: true, name: true, color: true } },
        assignedTo: { select: { id: true, name: true } }
      },
      orderBy: { createdAt: "desc" },
      take: 5
    })
  ]);

  // Handle workloadPerPE — use groupBy to avoid fetching all task rows
  let workloadPerPE = [];
  if (isAdmin) {
    const grouped = await prisma.task.groupBy({
      by: ['assignedToId', 'status'],
      _count: { id: true },
    });

    const userIds = [...new Set(grouped.map(g => g.assignedToId).filter(Boolean))];
    const users = await prisma.user.findMany({
      where: { id: { in: userIds } },
      select: { id: true, name: true }
    });
    const userMap = Object.fromEntries(users.map(u => [u.id, u.name]));

    const statsMap = {};
    grouped.forEach(g => {
      const uId = g.assignedToId || 'unassigned';
      if (!statsMap[uId]) {
        statsMap[uId] = { _id: uId, name: userMap[uId] || 'Unassigned', total: 0, pending: 0, in_progress: 0, completed: 0 };
      }
      const n = g._count.id;
      statsMap[uId].total += n;
      if (g.status === 'pending') statsMap[uId].pending += n;
      else if (g.status === 'in_progress') statsMap[uId].in_progress += n;
      else if (g.status === 'completed') statsMap[uId].completed += n;
    });

    workloadPerPE = Object.values(statsMap).sort((a, b) => b.total - a.total);
  }

  // Handle overdue tasks count
  const overdueTasksCount = await prisma.task.count({
    where: {
      ...taskFilter,
      dueDate: { lt: new Date() },
      status: { not: "completed" },
    }
  });

  // Normalize aggregated grouped queries to object forms
  const normalize = (arr, groupField, countField) => {
    const obj = {};
    arr.forEach(item => {
      if (item[groupField]) {
        obj[item[groupField]] = item[countField][groupField];
      }
    });
    return obj;
  };

  const recentTasks = recentTasksDB.map(t => ({
    ...t,
    _id: t.id,
    project: t.project ? { ...t.project, _id: t.project.id } : null,
    assignedTo: t.assignedTo ? { ...t.assignedTo, _id: t.assignedTo.id } : t.assignedToId
  }));

  res.status(200).json({
    success: true,
    dashboard: {
      tasks: {
        total: totalTasks,
        byStatus: normalize(tasksByStatus, 'status', '_count'),
        byPriority: normalize(tasksByPriority, 'priority', '_count'),
        overdue: overdueTasksCount,
      },
      projects: {
        total: totalProjects,
        byStatus: normalize(projectsByStatus, 'status', '_count'),
      },
      supportLogs: {
        total: totalSupportLogs,
      },
      recentTasks,
      workloadPerPE,
    },
  });
});

// @desc    Get workload from Google Sheets
// @route   GET /api/workload-dashboard
// @access  Private
const getWorkloadDashboard = asyncHandler(async (req, res) => {
  const spreadsheetId = "1VtmEsuRf-Y7W-PBrzHe_9RTOwDU6uRj6GpX1PGyhZm0";
  const sheetName = "Resource Bandwidth";
  const sheetUrl = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/gviz/tq?tqx=out:json&sheet=${encodeURIComponent(sheetName)}`;

  const response = await fetch(sheetUrl);
  if (!response.ok) {
    throw new Error(`Unable to fetch sheet data (${response.status})`);
  }

  const text = await response.text();
  const payloadMatch = text.match(/google\.visualization\.Query\.setResponse\((.*)\);?/s);
  if (!payloadMatch || !payloadMatch[1]) {
    throw new Error("Invalid sheet response format");
  }

  const payload = JSON.parse(payloadMatch[1]);
  const rows = (payload.table?.rows || []).map((row) => {
    const cells = row.c || [];
    // Parse Occupancy
const occupancyRaw =
  cells[4]?.f ??
  cells[4]?.v ??
  "";

const occupancyValue =
  parseFloat(
    String(occupancyRaw)
      .replace("%","")
      .trim()
  ) || 0;


// Parse Bandwidth
const bandwidthRaw =
  cells[5]?.f ??
  cells[5]?.v ??
  "";

const bandwidthValue =
  parseFloat(
    String(bandwidthRaw)
      .replace("%","")
      .trim()
  );

const finalBandwidth =
  isNaN(bandwidthValue)
    ? null
    : bandwidthValue;

    return {
  reviewer: cells[0]?.v ?? "",
  peName: (cells[1]?.v ?? "").toString().trim(),
  project: cells[2]?.v ?? "",
  activityType: cells[3]?.v ?? "",
  occupancy: occupancyValue,
  bandwidth: finalBandwidth,
};
  }).filter((item) => item.peName);

  const grouped = {};

// First pass — collect all bandwidth per team member
const bandwidthMap = {};

rows.forEach((row) => {

  const key = row.peName;

  if (row.bandwidth !== null) {

    const bw = Number(row.bandwidth);

    if (
      !bandwidthMap[key] ||
      bw > bandwidthMap[key]
    ) {
      bandwidthMap[key] = bw;
    }

  }

});

// Second pass — calculate occupancy
rows.forEach((row) => {

  const key = row.peName;

  if (!grouped[key]) {

    grouped[key] = {
      peName: key,
      totalOccupancy: 0,
      bandwidth: bandwidthMap[key] ?? 100,
      entries: []
    };

  }

  grouped[key].totalOccupancy +=
    Number(row.occupancy) || 0;

  grouped[key].entries.push(row);

});

  const results = Object.values(grouped).map((item) => {
    const totalOccupancy = Number(item.totalOccupancy.toFixed(1));
    const bandwidth = item.bandwidth ?? 100;
    const remainingBandwidth = Number((bandwidth - totalOccupancy).toFixed(1));

    let status = "Available";
    if (remainingBandwidth < 0) status = "Overloaded";
    else if (totalOccupancy >= bandwidth) status = "Fully Utilized";
    else if (totalOccupancy >= bandwidth * 0.5) status = "Moderate Load";

    return {
      ...item,
      totalOccupancy,
      bandwidth,
      remainingBandwidth,
      status,
    };
  }).sort((a, b) => b.totalOccupancy - a.totalOccupancy);

  const totalPEs = results.length;
  const averageOccupancy = totalPEs > 0
    ? Number((results.reduce((sum, r) => sum + r.totalOccupancy, 0) / totalPEs).toFixed(2))
    : 0;
  const availableCapacity = Number(results.reduce((sum, r) => sum + Math.max(0, (r.bandwidth ?? 100) - r.totalOccupancy), 0).toFixed(2));

  res.status(200).json({
    success: true,
    data: {
      summary: { totalPEs, averageOccupancy, availableCapacity },
      records: results,
      rawRows: rows,
    },
  });
});

module.exports = { getDashboard, getWorkloadDashboard };
