const prisma = require("../config/db");
const { asyncHandler } = require("../middleware/errorHandler");

const isAdminRole = (role) => ["manager", "lead"].includes(role);
const normalizeName = (value) => String(value || "").trim().toLowerCase();

const getWorkloads = asyncHandler(async (req, res) => {
  const userName = req.user?.name || "";
  const where = isAdminRole(req.user?.role)
    ? {}
    : { peName: { equals: userName, mode: "insensitive" } };

  const workloads = await prisma.workload.findMany({
    where,
    orderBy: { createdAt: "desc" }
  });
  res.json({ success: true, data: workloads });
});

const createWorkload = asyncHandler(async (req, res) => {
  const { peName, project, task, occupancy, reviewer } = req.body;
  if (!peName || !project || !task || occupancy === undefined || !reviewer) {
    return res.status(400).json({ success: false, message: "Missing required fields" });
  }

  const workload = await prisma.workload.create({
    data: {
      peName,
      project,
      task,
      occupancy: Number(occupancy),
      bandwidth: 100,
      reviewer,
    },
  });

  res.status(201).json({ success: true, data: workload });
});

const updateWorkload = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { peName, project, task, occupancy, reviewer } = req.body;

  const workload = await prisma.workload.update({
    where: { id },
    data: {
      peName,
      project,
      task,
      occupancy: Number(occupancy),
      bandwidth: 100,
      reviewer,
    },
  });

  res.json({ success: true, data: workload });
});

const deleteWorkload = asyncHandler(async (req, res) => {
  const { id } = req.params;

  await prisma.workload.delete({ where: { id } });

  res.json({ success: true, message: "Workload deleted" });
});

const getWorkloadDashboard = asyncHandler(async (req, res) => {
  const adminView = isAdminRole(req.user?.role);
  const currentUserName = req.user?.name || "";

  const [workloads, allUsers] = await Promise.all([
    prisma.workload.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.user.findMany({
      where: adminView
        ? { isActive: true }
        : { isActive: true, id: req.user.id },
      select: { id: true, name: true, department: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const visibleWorkloads = adminView
    ? workloads
    : workloads.filter((row) => normalizeName(row.peName) === normalizeName(currentUserName));

  const groupedData = {};

  // Seed every active user with zero values so they always appear in the dashboard
  allUsers.forEach((user) => {
    groupedData[user.name] = {
      peName: user.name,
      userId: user.id,
      department: user.department || null,
      totalOccupancy: 0,
      bandwidth: 100,
      records: [],
    };
  });

  // Merge workload entries (may include names not yet in User table — preserve them too)
  visibleWorkloads.forEach((row) => {
    const key = row.peName;
    if (!groupedData[key]) {
      groupedData[key] = {
        peName: key,
        userId: null,
        department: null,
        totalOccupancy: 0,
        bandwidth: 100,
        records: [],
      };
    }

    groupedData[key].totalOccupancy += Number(row.occupancy) || 0;
    groupedData[key].records.push(row);
  });

  const grouped = Object.values(groupedData).map((item) => {
    const totalOccupancy = Number(item.totalOccupancy.toFixed(1));
    const bandwidth = 100;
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

  const totalPEs = grouped.length;
  const averageOccupancy = totalPEs ? Number((grouped.reduce((sum, r) => sum + r.totalOccupancy, 0) / totalPEs).toFixed(1)) : 0;
  const availableCapacity = Number(grouped.reduce((sum, r) => sum + Math.max(0, r.remainingBandwidth), 0).toFixed(1));

  res.json({
    success: true,
    data: {
      summary: { totalPEs, averageOccupancy, availableCapacity },
      rawRows: visibleWorkloads,
      grouped,
    },
  });
});

module.exports = {
  getWorkloads,
  createWorkload,
  updateWorkload,
  deleteWorkload,
  getWorkloadDashboard,
};
