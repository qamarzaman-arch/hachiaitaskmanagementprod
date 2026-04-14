const https = require("https");
const jwt = require("jsonwebtoken");
const prisma = require("../config/db");
const { asyncHandler } = require("../middleware/errorHandler");

const normalizeText = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const tokenize = (value) => normalizeText(value).split(" ").filter(Boolean);

const safeNumber = (value) => Number.isFinite(Number(value)) ? Number(value) : 0;

const scoreTextMatch = (message, candidate) => {
  const messageNormalized = normalizeText(message);
  const candidateNormalized = normalizeText(candidate);
  const messageTokens = tokenize(message);
  const candidateTokens = tokenize(candidate);

  let score = 0;

  if (!candidateNormalized) return 0;
  if (messageNormalized.includes(candidateNormalized)) score += 12;
  if (candidateNormalized.includes(messageNormalized) && messageNormalized.length > 2) score += 8;

  candidateTokens.forEach((token) => {
    if (messageTokens.includes(token)) score += 4;
    else if (messageNormalized.includes(token)) score += 2;
  });

  return score;
};

const rankRecords = (message, records, buildText) =>
  records
    .map((record) => ({
      record,
      score: scoreTextMatch(message, buildText(record)),
    }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((item) => item.record);

const formatPercent = (value) => `${safeNumber(value).toFixed(1)}%`;

const formatDate = (value) => (value ? new Date(value).toISOString().split("T")[0] : null);

const buildTable = (title, columns, rows) => ({ title, columns, rows });

const buildWorkloadGroups = (rows) => {
  const groupedMap = new Map();

  rows.forEach((row) => {
    const key = row.peName.trim();
    const existing = groupedMap.get(key) || {
      peName: row.peName,
      totalOccupancy: 0,
      bandwidth: 100,
      records: [],
    };

    existing.totalOccupancy += safeNumber(row.occupancy);
    existing.records.push(row);
    groupedMap.set(key, existing);
  });

  return [...groupedMap.values()]
    .map((item) => {
      const totalOccupancy = Number(item.totalOccupancy.toFixed(1));
      const bandwidth = 100;
      const remainingBandwidth = Number((bandwidth - totalOccupancy).toFixed(1));

      let status = "Available";
      if (remainingBandwidth < 0) status = "Overloaded";
      else if (totalOccupancy >= bandwidth) status = "Fully Utilized";
      else if (totalOccupancy >= 50) status = "Moderate Load";

      return {
        ...item,
        totalOccupancy,
        bandwidth,
        remainingBandwidth,
        status,
      };
    })
    .sort((a, b) => b.totalOccupancy - a.totalOccupancy);
};

const isWorkloadQuery = (message) => /workload|bandwidth|capacity|occupancy|load|utili[sz]ed/.test(normalizeText(message));

const buildWorkloadText = (item) =>
  [
    item.peName,
    item.projects?.join(" "),
    item.status,
    item.remainingBandwidth,
    item.totalOccupancy,
  ]
    .filter(Boolean)
    .join(" ");

const buildUserText = (user) =>
  [
    user.name,
    user.email,
    user.role,
    (user.isActive ?? user.active) ? "active" : "inactive",
  ]
    .filter(Boolean)
    .join(" ");

const buildPersonMatches = (message, users) => {
  const normalizedMessage = normalizeText(message);
  const queryTokens = tokenize(normalizedMessage).filter(Boolean);

  return [...(Array.isArray(users) ? users : [])]
    .map((user) => {
      const candidateName = normalizeText(user.name);
      const exactMatch = queryTokens.some((token) => candidateName === token || candidateName.includes(token) || token.includes(candidateName));
      const score = scoreTextMatch(message, buildUserText(user)) + (exactMatch ? 20 : 0);
      return { ...user, _score: score, _exactMatch: exactMatch };
    })
    .filter((user) => user._score > 0)
    .sort((a, b) => b._score - a._score || a.name.localeCompare(b.name));
};

const buildPersonWorkloadDashboard = (resolvedUser, snapshot) => {
  const normalizedName = normalizeText(resolvedUser.name);
  const workloads = Array.isArray(snapshot?.workloads) ? snapshot.workloads : [];
  const tasks = Array.isArray(snapshot?.tasks) ? snapshot.tasks : [];
  const supportLogs = Array.isArray(snapshot?.supportLogs) ? snapshot.supportLogs : [];

  const userWorkloads = workloads.filter((item) => normalizeText(item.peName) === normalizedName);
  const userTasks = tasks.filter((task) => {
    const assigneeName = normalizeText(task.assignee?.name || task.assignee || "");
    return assigneeName === normalizedName || task.assignedToId === resolvedUser.id;
  });
  const userSupportLogs = supportLogs.filter((log) => {
    const peName = normalizeText(log.pe?.name || log.pe || "");
    return peName === normalizedName || log.peId === resolvedUser.id;
  });

  const completedTasks = userTasks.filter((task) => task.status === "completed").length;
  const inProgressTasks = userTasks.filter((task) => task.status === "in_progress").length;
  const overdueTasks = userTasks.filter((task) => task.dueDate && task.status !== "completed" && new Date(task.dueDate) < new Date()).length;
  const totalOccupancy = userWorkloads.reduce((sum, item) => sum + Number(item.totalOccupancy || 0), 0);
  const maxRemaining = userWorkloads.length
    ? Math.max(...userWorkloads.map((item) => Number(item.remainingBandwidth ?? 0)))
    : null;

  return {
    kind: "dashboard",
    title: `${resolvedUser.name} Workload`,
    subtitle: "Resolved from Users list first, then matched to workload rows and tasks",
    summary: [
      `Resolved person: ${resolvedUser.name} (${resolvedUser.role})`,
      userWorkloads.length
        ? `Found ${userWorkloads.length} workload record${userWorkloads.length === 1 ? "" : "s"} for this person.`
        : "No direct workload row was found, so the bot is showing assigned tasks and support activity instead.",
    ],
    metrics: [
      { label: "Tasks", value: userTasks.length, hint: `${completedTasks} completed · ${inProgressTasks} in progress` },
      { label: "Overdue", value: overdueTasks, hint: "task due dates" },
      { label: "Support Logs", value: userSupportLogs.length, hint: "linked to this person" },
      { label: "Workload Rows", value: userWorkloads.length, hint: totalOccupancy ? `${totalOccupancy}% total occupancy` : "no direct row" },
      { label: "Bandwidth", value: maxRemaining === null ? "-" : `${maxRemaining}%`, hint: "from workload rows" },
    ],
    tables: [
      {
        title: "Assigned Tasks",
        columns: ["Task", "Project", "Status", "Priority", "Due Date"],
        rows: userTasks.length
          ? userTasks.slice(0, 8).map((task) => [
              task.title,
              task.project?.name || task.project || "-",
              task.status,
              task.priority,
              task.dueDate || "-",
            ])
          : [[resolvedUser.name, "-", "No assigned tasks found", "-", "-"]],
      },
      {
        title: "Workload Records",
        columns: ["Team Member", "Occupancy", "Remaining", "Status"],
        rows: userWorkloads.length
          ? userWorkloads.map((item) => [
              item.peName,
              `${item.totalOccupancy}%`,
              `${item.remainingBandwidth}% free`,
              item.status,
            ])
          : [[resolvedUser.name, "No direct workload row", "Check tasks", "Resolved from Users"]],
      },
      {
        title: "Support Logs",
        columns: ["Type", "Project", "Status", "Date"],
        rows: userSupportLogs.length
          ? userSupportLogs.slice(0, 8).map((log) => [
              log.issueType,
              log.project?.name || log.project || "-",
              log.status,
              log.date || "-",
            ])
          : [[resolvedUser.name, "-", "No support logs found", "-"]],
      },
    ],
    insights: [],
    highlights: {
      users: [{ name: resolvedUser.name, role: resolvedUser.role, active: resolvedUser.isActive ?? resolvedUser.active }],
      tasks: userTasks.slice(0, 3).map((task) => ({
        title: task.title,
        status: task.status,
        priority: task.priority,
        project: task.project?.name || task.project || null,
      })),
      workloads: userWorkloads.slice(0, 3),
      supportLogs: userSupportLogs.slice(0, 3).map((log) => ({
        issueType: log.issueType,
        status: log.status,
        project: log.project?.name || log.project || null,
      })),
    },
  };
};

const buildWorkloadResponse = (message, snapshot) => {
  const normalizedMessage = normalizeText(message);
  if (!isWorkloadQuery(message)) return null;

  const genericWords = new Set([
    "what",
    "whats",
    "is",
    "are",
    "the",
    "a",
    "an",
    "for",
    "of",
    "to",
    "in",
    "on",
    "show",
    "tell",
    "give",
    "me",
    "workload",
    "bandwidth",
    "capacity",
    "occupancy",
    "load",
    "utilized",
    "utilised",
    "please",
  ]);

  const queryTokens = tokenize(normalizedMessage).filter((token) => !genericWords.has(token));
  const workloads = Array.isArray(snapshot?.workloads) ? snapshot.workloads : [];
  const users = Array.isArray(snapshot?.users) ? snapshot.users : [];
  const userCandidates = users
    .map((user) => {
      const exactMatch = queryTokens.some((token) => {
        const candidateName = normalizeText(user.name);
        return candidateName === token || candidateName.includes(token) || token.includes(candidateName);
      });
      const score = scoreTextMatch(message, buildUserText(user)) + (exactMatch ? 16 : 0);
      return { ...user, _score: score, _exactMatch: exactMatch };
    })
    .filter((user) => user._score > 0)
    .sort((a, b) => b._score - a._score || a.name.localeCompare(b.name));

  const resolvedUser = userCandidates[0] || null;
  const workloadScope = resolvedUser
    ? workloads.filter((item) => normalizeText(item.peName) === normalizeText(resolvedUser.name))
    : workloads;

  const workloadCandidates = workloadScope
    .map((item) => {
      const candidateName = normalizeText(item.peName);
      const exactMatch = queryTokens.some((token) => candidateName === token || candidateName.includes(token) || token.includes(candidateName));
      const score = scoreTextMatch(message, buildWorkloadText(item)) + (exactMatch ? 20 : 0);
      return { ...item, _score: score, _exactMatch: exactMatch };
    })
    .filter((item) => item._score > 0)
    .sort((a, b) => b._score - a._score || b.totalOccupancy - a.totalOccupancy);

  if (resolvedUser && !workloadCandidates.length) {
    return buildPersonWorkloadDashboard(resolvedUser, snapshot);
  }

  if (!workloadCandidates.length) {
    const fallbackOptions = userCandidates.length
      ? userCandidates.slice(0, 3).map((user) => ({
          label: user.name,
          value: user.name,
          hint: `${user.role}${(user.isActive ?? user.active) === false ? " · inactive" : ""}`,
        }))
      : workloads.slice(0, 3).map((item) => ({
          label: item.peName,
          value: item.peName,
          hint: `${item.totalOccupancy}% occupancy`,
        }));

    return {
      kind: "clarification",
      title: "Which workload do you mean?",
      question: userCandidates.length
        ? "I found that person in the Users list, but there is no matching workload record yet. Please choose the exact person."
        : "I couldn't find a close workload match. Please type the team member name more exactly.",
      options: fallbackOptions,
    };
  }

  const top = workloadCandidates[0];
  const second = workloadCandidates[1] || null;
  const ambiguous =
    second &&
    second._score >= Math.max(8, top._score - 2) &&
    !top._exactMatch &&
    !second._exactMatch &&
    queryTokens.length <= 2;

  if (ambiguous) {
    return {
      kind: "clarification",
      title: "Which workload do you mean?",
      question: "I found multiple similar names. Please choose the correct team member.",
      options: workloadCandidates.slice(0, 4).map((item) => ({
        label: item.peName,
        value: item.peName,
        hint: `${item.totalOccupancy}% occupancy`,
      })),
    };
  }

  return {
    kind: "workload",
    title: `${top.peName} Workload`,
    subtitle: "Compact live workload card",
    peName: top.peName,
    occupancy: top.totalOccupancy,
    remainingBandwidth: top.remainingBandwidth,
    status: top.status,
    projects: (Array.isArray(top.records) ? top.records : [])
      .map((record) => record.project)
      .filter(Boolean),
  };
};

const buildWorkspaceSnapshot = async (message) => {
  const [
    projects,
    tasks,
    users,
    supportLogs,
    workloads,
  ] = await Promise.all([
    prisma.project.findMany({
      select: {
        id: true,
        name: true,
        clientName: true,
        description: true,
        status: true,
        initialScope: true,
        additionalScope: true,
        completedScope: true,
        startDate: true,
        endDate: true,
        createdAt: true,
        updatedAt: true,
        createdBy: { select: { id: true, name: true, email: true } },
        assignedPEs: { select: { id: true, name: true, email: true } },
        _count: { select: { tasks: true, supportLogs: true } },
      },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.task.findMany({
      select: {
        id: true,
        title: true,
        description: true,
        process: true,
        taskType: true,
        priority: true,
        status: true,
        completionPercent: true,
        latestComment: true,
        clientName: true,
        ownerOfProject: true,
        activityType: true,
        projectPhase: true,
        startDate: true,
        dueDate: true,
        completedAt: true,
        estimatedTime: true,
        actualTime: true,
        createdAt: true,
        updatedAt: true,
        project: { select: { id: true, name: true, clientName: true, status: true } },
        assignedTo: { select: { id: true, name: true, email: true } },
        createdBy: { select: { id: true, name: true, email: true } },
      },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        lastLogin: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.supportLog.findMany({
      select: {
        id: true,
        issueType: true,
        description: true,
        resolution: true,
        timeSpent: true,
        date: true,
        status: true,
        resolvedAt: true,
        createdAt: true,
        updatedAt: true,
        project: { select: { id: true, name: true, clientName: true, status: true } },
        pe: { select: { id: true, name: true, email: true } },
        createdBy: { select: { id: true, name: true, email: true } },
      },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.workload.findMany({
      select: {
        id: true,
        peName: true,
        project: true,
        task: true,
        occupancy: true,
        bandwidth: true,
        reviewer: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: { updatedAt: "desc" },
    }),
  ]);

  const projectStatuses = projects.reduce((acc, project) => {
    acc[project.status] = (acc[project.status] || 0) + 1;
    return acc;
  }, {});

  const taskStatuses = tasks.reduce((acc, task) => {
    acc[task.status] = (acc[task.status] || 0) + 1;
    return acc;
  }, {});

  const taskPriorities = tasks.reduce((acc, task) => {
    acc[task.priority] = (acc[task.priority] || 0) + 1;
    return acc;
  }, {});

  const activeUsers = users.filter((user) => user.isActive).length;
  const usersByRole = users.reduce((acc, user) => {
    acc[user.role] = (acc[user.role] || 0) + 1;
    return acc;
  }, {});

  const supportStatusCounts = supportLogs.reduce((acc, log) => {
    acc[log.status] = (acc[log.status] || 0) + 1;
    return acc;
  }, {});

  const overdueTasks = tasks.filter(
    (task) => task.dueDate && new Date(task.dueDate) < new Date() && task.status !== "completed"
  );

  const workloadGroups = buildWorkloadGroups(workloads);
  const workloadAverage = workloadGroups.length
    ? Number((workloadGroups.reduce((sum, item) => sum + item.totalOccupancy, 0) / workloadGroups.length).toFixed(1))
    : 0;

  const buildProjectText = (project) =>
    [
      project.name,
      project.clientName,
      project.status,
      project.description,
      project.createdBy?.name,
      project.assignedPEs?.map((person) => `${person.name} ${person.email}`).join(" "),
    ]
      .filter(Boolean)
      .join(" ");

  const buildTaskText = (task) =>
    [
      task.title,
      task.description,
      task.process,
      task.taskType,
      task.status,
      task.priority,
      task.clientName,
      task.ownerOfProject,
      task.activityType,
      task.projectPhase,
      task.project?.name,
      task.assignedTo?.name,
      task.createdBy?.name,
    ]
      .filter(Boolean)
      .join(" ");

  const buildUserText = (user) => [user.name, user.email, user.role, user.isActive ? "active" : "inactive"].join(" ");
  const buildSupportText = (log) =>
    [
      log.issueType,
      log.description,
      log.resolution,
      log.status,
      log.project?.name,
      log.pe?.name,
      log.createdBy?.name,
    ]
      .filter(Boolean)
      .join(" ");

  const matchedProjects = rankRecords(message, projects, buildProjectText).slice(0, 5);
  const matchedTasks = rankRecords(message, tasks, buildTaskText).slice(0, 8);
  const matchedUsers = rankRecords(message, users, buildUserText).slice(0, 5);
  const matchedSupportLogs = rankRecords(message, supportLogs, buildSupportText).slice(0, 5);

  return {
    snapshotAt: new Date().toISOString(),
    summary: {
      projects: {
        total: projects.length,
        byStatus: projectStatuses,
        completed: projectStatuses.completed || 0,
        active: projectStatuses.active || 0,
        onHold: projectStatuses.on_hold || 0,
      },
      tasks: {
        total: tasks.length,
        byStatus: taskStatuses,
        byPriority: taskPriorities,
        overdue: overdueTasks.length,
      },
      users: {
        total: users.length,
        active: activeUsers,
        inactive: users.length - activeUsers,
        byRole: usersByRole,
      },
      supportLogs: {
        total: supportLogs.length,
        byStatus: supportStatusCounts,
      },
      workloads: {
        totalRecords: workloads.length,
        totalPEs: workloadGroups.length,
        averageOccupancy: workloadAverage,
        busiest: workloadGroups[0] || null,
        leastBusy: [...workloadGroups].sort((a, b) => b.remainingBandwidth - a.remainingBandwidth)[0] || null,
      },
    },
    projects: projects.map((project) => ({
      id: project.id,
      name: project.name,
      clientName: project.clientName,
      status: project.status,
      completedScope: project.completedScope,
      initialScope: project.initialScope,
      additionalScope: project.additionalScope,
      totalScope: project.initialScope + project.additionalScope,
      remainingScope: Math.max(0, project.initialScope + project.additionalScope - project.completedScope),
      completionPercentage:
        project.initialScope + project.additionalScope === 0
          ? 0
          : Math.min(100, Math.round((project.completedScope / (project.initialScope + project.additionalScope)) * 100)),
      assignees: project.assignedPEs.map((pe) => pe.name),
      taskCount: project._count.tasks,
      supportLogCount: project._count.supportLogs,
      startDate: formatDate(project.startDate),
      endDate: formatDate(project.endDate),
      createdBy: project.createdBy?.name || null,
    })),
    recentTasks: tasks.slice(0, 12).map((task) => ({
      id: task.id,
      title: task.title,
      status: task.status,
      priority: task.priority,
      project: task.project?.name || task.clientName || null,
      assignee: task.assignedTo?.name || null,
      dueDate: formatDate(task.dueDate),
      completionPercent: task.completionPercent ?? null,
    })),
    recentSupportLogs: supportLogs.slice(0, 10).map((log) => ({
      id: log.id,
      issueType: log.issueType,
      status: log.status,
      project: log.project?.name || null,
      pe: log.pe?.name || null,
      date: formatDate(log.date),
    })),
    tasks: tasks.map((task) => ({
      id: task.id,
      title: task.title,
      status: task.status,
      priority: task.priority,
      project: task.project?.name || task.clientName || null,
      assignee: task.assignedTo?.name || null,
      assignedToId: task.assignedTo?.id || null,
      dueDate: formatDate(task.dueDate),
      actualTime: task.actualTime ?? null,
      estimatedTime: task.estimatedTime ?? null,
      projectPhase: task.projectPhase || null,
      activityType: task.activityType || null,
      latestComment: task.latestComment || null,
    })),
    supportLogs: supportLogs.map((log) => ({
      id: log.id,
      issueType: log.issueType,
      status: log.status,
      project: log.project?.name || null,
      pe: log.pe?.name || null,
      peId: log.pe?.id || null,
      date: formatDate(log.date),
      resolution: log.resolution || null,
    })),
    users: users.map((user) => ({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      active: user.isActive,
      lastLogin: formatDate(user.lastLogin),
    })),
    workloads: workloadGroups.slice(0, 20).map((item) => ({
      peName: item.peName,
      totalOccupancy: item.totalOccupancy,
      remainingBandwidth: item.remainingBandwidth,
      status: item.status,
      projects: item.records.map((row) => row.project),
    })),
    matched: {
      projects: matchedProjects.map((project) => ({
        name: project.name,
        clientName: project.clientName,
        status: project.status,
        taskCount: project._count.tasks,
        completionPercentage:
          project.initialScope + project.additionalScope === 0
            ? 0
            : Math.min(100, Math.round((project.completedScope / (project.initialScope + project.additionalScope)) * 100)),
      })),
      tasks: matchedTasks.map((task) => ({
        title: task.title,
        status: task.status,
        priority: task.priority,
        project: task.project?.name || task.clientName || null,
        assignee: task.assignedTo?.name || null,
      })),
      users: matchedUsers.map((user) => ({
        name: user.name,
        email: user.email,
        role: user.role,
        active: user.isActive,
      })),
      supportLogs: matchedSupportLogs.map((log) => ({
        issueType: log.issueType,
        status: log.status,
        project: log.project?.name || null,
        pe: log.pe?.name || null,
      })),
    },
  };
};

const buildSmartInsights = (snapshot) => {
  const now = new Date();
  const insights = [];
  const taskOverdueThreshold = 5;
  const projectRiskThreshold = 20;
  const projectDueSoonDays = 30;
  const workloadHotThreshold = 70;
  const workloadSpreadThreshold = 20;

  const overdueTasks = snapshot.recentTasks.filter(
    (task) => task.dueDate && new Date(task.dueDate) < now && task.status !== "completed"
  );

  if (snapshot.summary.tasks.overdue > taskOverdueThreshold) {
    const topOverdue = overdueTasks.slice(0, 3).map((task) => task.title).filter(Boolean);
    insights.push({
      type: "warning",
      title: "Overdue task spike",
      text: `${snapshot.summary.tasks.overdue} overdue tasks, above the threshold of ${taskOverdueThreshold}.`,
      detail: topOverdue.length ? `Examples: ${topOverdue.join(", ")}.` : null,
    });
  }

  const riskyProjects = snapshot.projects
    .map((project) => {
      if (!project.endDate) return null;

      const startDate = project.startDate ? new Date(project.startDate) : null;
      const endDate = new Date(project.endDate);
      if (Number.isNaN(endDate.getTime())) return null;

      const totalWindow = Math.max(1, endDate.getTime() - (startDate ? startDate.getTime() : now.getTime()));
      const elapsedWindow = Math.max(0, now.getTime() - (startDate ? startDate.getTime() : now.getTime()));
      const dueSoonDays = Math.ceil((endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
      const expectedCompletion = Math.min(100, Math.max(0, (elapsedWindow / totalWindow) * 100));

      const progressGap = expectedCompletion - project.completionPercentage;
      const isRisky =
        dueSoonDays <= projectDueSoonDays &&
        (project.completionPercentage < 40 || progressGap >= projectRiskThreshold || dueSoonDays <= 0);

      if (!isRisky) return null;

      return {
        name: project.name,
        clientName: project.clientName,
        completionPercentage: project.completionPercentage,
        dueSoonDays,
        expectedCompletion: Number(expectedCompletion.toFixed(1)),
        progressGap: Number(progressGap.toFixed(1)),
      };
    })
    .filter(Boolean)
    .sort((a, b) => b.progressGap - a.progressGap);

  if (riskyProjects.length) {
    const top = riskyProjects[0];
    insights.push({
      type: "warning",
      title: "Project at risk",
      text: `${top.name} is at ${top.completionPercentage}% complete with ${top.dueSoonDays <= 0 ? "no time left" : `${top.dueSoonDays} days left`}.`,
      detail: `Expected around ${top.expectedCompletion}% by now, gap ${top.progressGap}%.`,
    });
  }

  const workloadGroups = snapshot.workloads || [];
  if (workloadGroups.length) {
    const sortedWorkloads = [...workloadGroups].sort((a, b) => b.totalOccupancy - a.totalOccupancy);
    const hottest = sortedWorkloads[0];
    const average = snapshot.summary.workloads.averageOccupancy || 0;
    const secondHot = sortedWorkloads[1]?.totalOccupancy ?? 0;
    const spread = hottest.totalOccupancy - average;
    const dominationGap = hottest.totalOccupancy - secondHot;

    if (hottest.totalOccupancy >= workloadHotThreshold && spread >= workloadSpreadThreshold && dominationGap >= 10) {
      insights.push({
        type: "critical",
        title: "Workload imbalance",
        text: `${hottest.peName} is at ${hottest.totalOccupancy}% occupancy, much hotter than the team average of ${average}%.`,
        detail: secondHot
          ? `Next busiest is ${sortedWorkloads[1].peName} at ${sortedWorkloads[1].totalOccupancy}%.`
          : null,
      });
    }
  }

  return insights.slice(0, 3);
};

const buildDashboardResponse = (message, snapshot) => {
  const normalizedMessage = normalizeText(message);
  const { summary, matched, projects, recentTasks, workloads, recentSupportLogs } = snapshot;
  const insights = buildSmartInsights(snapshot);
  const workloadGroups = Array.isArray(workloads) ? workloads : [];
  const genericWords = new Set([
    "what",
    "whats",
    "is",
    "are",
    "the",
    "a",
    "an",
    "for",
    "of",
    "to",
    "in",
    "on",
    "show",
    "tell",
    "give",
    "me",
    "status",
    "project",
    "projects",
    "client",
    "clients",
    "space",
    "spaces",
    "portfolio",
    "please",
  ]);

  const meaningfulTokens = tokenize(normalizedMessage).filter((token) => !genericWords.has(token));
  const isSpecificProjectQuery = /project|projects|status|space|spaces|portfolio/.test(normalizedMessage) && meaningfulTokens.length >= 2;
  const isSpecificWorkloadQuery = /workload|bandwidth|occupancy|capacity|load|utili[sz]ed/.test(normalizedMessage) && meaningfulTokens.length >= 1;

  const buildProjectText = (project) =>
    [
      project.name,
      project.clientName,
      project.status,
      project.createdBy,
      project.assignees?.join(" "),
      project.startDate,
      project.endDate,
    ]
      .filter(Boolean)
      .join(" ");

  const projectCandidates = [...projects]
    .map((project) => ({
      ...project,
      _score: scoreTextMatch(message, buildProjectText(project)),
    }))
    .filter((project) => project._score > 0)
    .sort((a, b) => b._score - a._score || b.completionPercentage - a.completionPercentage);

  const topProject = projectCandidates[0] || null;
  const focusClientName = topProject?.clientName ? normalizeText(topProject.clientName) : "";
  const focusedProjects = isSpecificProjectQuery && focusClientName
    ? projects.filter(
        (project) =>
          normalizeText(project.clientName) === focusClientName ||
          normalizeText(project.name).includes(focusClientName)
      )
    : projectCandidates.slice(0, 5);
  const projectRows = (focusedProjects.length ? focusedProjects : projectCandidates.slice(0, 5)).map((project) => [
    project.name,
    project.clientName || "-",
    project.status,
    `${project.completionPercentage}%`,
    project.taskCount,
  ]);

  const buildWorkloadText = (item) =>
    [
      item.peName,
      item.projects?.join(" "),
      item.status,
      item.remainingBandwidth,
      item.totalOccupancy,
    ]
      .filter(Boolean)
      .join(" ");

  const workloadCandidates = [...workloadGroups]
    .map((item) => ({
      ...item,
      _score: scoreTextMatch(message, buildWorkloadText(item)),
    }))
    .filter((item) => item._score > 0)
    .sort((a, b) => b._score - a._score || b.totalOccupancy - a.totalOccupancy);

  const topWorkload = workloadCandidates[0] || null;
  const focusedWorkloads = isSpecificWorkloadQuery && topWorkload
    ? workloadGroups.filter((item) => normalizeText(item.peName) === normalizeText(topWorkload.peName))
    : workloadCandidates.slice(0, 5);
  const workloadRows = (focusedWorkloads.length ? focusedWorkloads : workloadCandidates.slice(0, 5)).map((item) => [
    item.peName,
    `${item.totalOccupancy}%`,
    `${item.remainingBandwidth}% free`,
    item.status,
  ]);

  const metrics = isSpecificProjectQuery && topProject
    ? [
        { label: "Related Projects", value: focusedProjects.length, hint: topProject.clientName },
        { label: "Active", value: focusedProjects.filter((project) => project.status === "active").length, hint: "matching client" },
        { label: "On Hold", value: focusedProjects.filter((project) => project.status === "on_hold").length, hint: "matching client" },
        {
          label: "Avg Complete",
          value: focusedProjects.length
            ? Math.round(focusedProjects.reduce((sum, project) => sum + project.completionPercentage, 0) / focusedProjects.length)
            : 0,
          hint: "client scope",
        },
        {
          label: "Tasks",
          value: focusedProjects.reduce((sum, project) => sum + (project.taskCount || 0), 0),
          hint: "linked projects",
        },
      ]
    : [
        { label: "Projects", value: summary.projects.total, hint: `${summary.projects.active} active` },
        { label: "Tasks", value: summary.tasks.total, hint: `${summary.tasks.overdue} overdue` },
        { label: "Users", value: summary.users.total, hint: `${summary.users.active} active` },
        { label: "Support Logs", value: summary.supportLogs.total, hint: "tracked in DB" },
        { label: "Workloads", value: summary.workloads.totalPEs, hint: `${summary.workloads.averageOccupancy}% avg occupancy` },
      ];

  const taskRows = (matched.tasks.length ? matched.tasks : recentTasks.slice(0, 5)).map((task) => [
    task.title,
    task.project || "-",
    task.status,
    task.priority,
    task.assignee || "-",
  ]);

  const supportRows = (matched.supportLogs.length ? matched.supportLogs : recentSupportLogs.slice(0, 5)).map((log) => [
    log.issueType,
    log.project || "-",
    log.pe || "-",
    log.status,
  ]);

  const tables = [];
  if (/project|projects|spaces|portfolio|status/.test(normalizedMessage)) {
    if (isSpecificProjectQuery && focusClientName) {
      tables.push(
        buildTable(
          `${topProject?.clientName || "Project"} Status`,
          ["Project", "Client", "Status", "Complete", "Tasks"],
          projectRows
        )
      );
    } else {
      tables.push(
        buildTable("Projects", ["Project", "Client", "Status", "Complete", "Tasks"], projectRows),
        buildTable(
          "Project Status Breakdown",
          ["Status", "Count"],
          Object.entries(summary.projects.byStatus).map(([status, count]) => [status, count])
        )
      );
    }
  } else if (/task|tasks|deadline|due|overdue/.test(normalizedMessage)) {
    tables.push(
      buildTable("Tasks", ["Task", "Project", "Status", "Priority", "Assignee"], taskRows),
      buildTable(
        "Task Status Breakdown",
        ["Status", "Count"],
        Object.entries(summary.tasks.byStatus).map(([status, count]) => [status, count])
      )
    );
  } else if (/workload|bandwidth|capacity|occupancy|load|utili[sz]ed/.test(normalizedMessage)) {
    if (isSpecificWorkloadQuery && topWorkload) {
      const topWorkloadProjects = (Array.isArray(topWorkload.records) ? topWorkload.records : [])
        .map((record) => record.project)
        .filter(Boolean)
        .join(", ") || "-";

      tables.push(
        buildTable(
          `${topWorkload.peName} Workload`,
          ["Team Member", "Occupancy", "Remaining", "Status", "Projects"],
          [
            [
              topWorkload.peName,
              `${topWorkload.totalOccupancy}%`,
              `${topWorkload.remainingBandwidth}% free`,
              topWorkload.status,
              topWorkloadProjects,
            ],
          ]
        )
      );
    } else {
      tables.push(
        buildTable("Workloads", ["Team Member", "Occupancy", "Remaining", "Status"], workloadRows),
        buildTable(
          "Workload Leaders",
          ["Team Member", "Occupancy", "Remaining"],
          workloadGroups.slice(0, 5).map((item) => [item.peName, `${item.totalOccupancy}%`, `${item.remainingBandwidth}%`])
        )
      );
    }
  } else if (/support|issue|maintenance|log|ticket/.test(normalizedMessage)) {
    tables.push(
      buildTable("Support Logs", ["Type", "Project", "Team Member", "Status"], supportRows),
      buildTable(
        "Support Status Breakdown",
        ["Status", "Count"],
        Object.entries(summary.supportLogs.byStatus).map(([status, count]) => [status, count])
      )
    );
  } else if (/user|team|people|member|pe/.test(normalizedMessage)) {
    tables.push(
      buildTable(
        "People",
        ["Name", "Email", "Role", "Active"],
        matched.users.slice(0, 5).map((user) => [user.name, user.email, user.role, user.active ? "Yes" : "No"])
      ),
      buildTable(
        "Users by Role",
        ["Role", "Count"],
        Object.entries(summary.users.byRole).map(([role, count]) => [role, count])
      )
    );
  } else {
    tables.push(
      buildTable("Projects", ["Project", "Client", "Status", "Complete", "Tasks"], projectRows),
      buildTable("Tasks", ["Task", "Project", "Status", "Priority", "Assignee"], taskRows),
      buildTable("Workloads", ["Team Member", "Occupancy", "Remaining", "Status"], workloadRows),
      buildTable("Support Logs", ["Type", "Project", "Team Member", "Status"], supportRows)
    );
  }

  return {
    kind: "dashboard",
    title:
      /project|projects|spaces|portfolio/.test(normalizedMessage)
        ? (isSpecificProjectQuery && topProject ? `${topProject.clientName} Status` : "Project Dashboard")
        : /task|tasks/.test(normalizedMessage)
          ? "Task Dashboard"
          : /workload|bandwidth|capacity|occupancy|load/.test(normalizedMessage)
            ? (isSpecificWorkloadQuery && topWorkload ? `${topWorkload.peName} Workload` : "Workload Dashboard")
            : /support|issue|maintenance|log|ticket/.test(normalizedMessage)
              ? "Support Dashboard"
              : "Workspace Dashboard",
    subtitle: "Live data from the workspace database",
    summary: isSpecificProjectQuery && topProject
      ? [
          `${topProject.clientName}: ${focusedProjects.length} related project${focusedProjects.length === 1 ? "" : "s"} found.`,
          `Showing only matches related to ${topProject.clientName}.`,
        ]
      : isSpecificWorkloadQuery && topWorkload
        ? [
            `${topWorkload.peName}: ${topWorkload.totalOccupancy}% occupancy with ${topWorkload.remainingBandwidth}% free.`,
            `Showing only workload records for ${topWorkload.peName}.`,
          ]
      : [
          `Projects: ${summary.projects.total} total, ${summary.projects.active} active, ${summary.projects.onHold} on hold.`,
          `Tasks: ${summary.tasks.total} total, ${summary.tasks.overdue} overdue, ${summary.tasks.byStatus.completed || 0} completed.`,
          `Workloads: ${summary.workloads.totalPEs} team member entries, ${summary.workloads.averageOccupancy}% average occupancy.`,
        ],
    insights,
    metrics,
    tables,
    highlights: {
      projects: isSpecificProjectQuery
        ? focusedProjects.slice(0, 3).map((project) => ({
            name: project.name,
            clientName: project.clientName,
            status: project.status,
            completionPercentage: project.completionPercentage,
            taskCount: project.taskCount,
          }))
        : matched.projects.slice(0, 3),
      tasks: isSpecificProjectQuery || isSpecificWorkloadQuery ? [] : matched.tasks.slice(0, 3),
      workloads: isSpecificProjectQuery
        ? []
        : isSpecificWorkloadQuery
          ? focusedWorkloads.slice(0, 3).map((item) => ({
              peName: item.peName,
              totalOccupancy: item.totalOccupancy,
              remainingBandwidth: item.remainingBandwidth,
              status: item.status,
            }))
          : workloadGroups.slice(0, 3),
      supportLogs: isSpecificProjectQuery || isSpecificWorkloadQuery ? [] : matched.supportLogs.slice(0, 3),
    },
  };
};

const buildClarificationResponse = (message, snapshot) => {
  if (!isWorkloadQuery(message)) return null;
  const queryTokens = tokenize(message).filter((token) => !new Set(["what", "whats", "is", "are", "the", "a", "an", "for", "of", "to", "in", "on", "show", "tell", "give", "me", "workload", "bandwidth", "capacity", "occupancy", "load", "utilized", "utilised", "please"]).has(token));
  if (!queryTokens.length) return null;

  const workloads = Array.isArray(snapshot?.workloads) ? snapshot.workloads : [];
  const matches = [...workloads]
    .map((item) => ({
      ...item,
      score: scoreTextMatch(message, buildWorkloadText(item)) + (normalizeText(item.peName) === queryTokens.join(" ") ? 20 : 0),
    }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || b.totalOccupancy - a.totalOccupancy);

  if (matches.length < 2) return null;

  const top = matches[0];
  const second = matches[1];
  const ambiguous =
    top &&
    second &&
    second.score >= Math.max(8, top.score - 2) &&
    !normalizeText(top.peName).includes(normalizeText(queryTokens.join(" "))) &&
    queryTokens.length <= 2;

  if (!ambiguous) return null;

  return {
    kind: "clarification",
    title: "Which workload do you mean?",
    question: "I found multiple similar names. Please choose the correct team member.",
    options: matches.slice(0, 4).map((item) => ({
      label: item.peName,
      value: item.peName,
      hint: `${item.totalOccupancy}% occupancy`,
    })),
  };
};

const buildDirectAnswer = (message, snapshot) => {
  const normalizedMessage = normalizeText(message);
  const { summary, matched, projects, recentTasks, workloads, recentSupportLogs } = snapshot;

  if (!normalizedMessage) {
    return `I can answer about ${summary.projects.total} projects, ${summary.tasks.total} tasks, ${summary.users.total} users, ${summary.supportLogs.total} support logs, and ${summary.workloads.totalRecords} workload records. Ask me about a project, task, person, workload, or status summary.`;
  }

  if (/project|projects|spaces|status|portfolio/.test(normalizedMessage)) {
    const statusBits = Object.entries(summary.projects.byStatus)
      .map(([status, count]) => `${status}: ${count}`)
      .join(", ");
    const projectHits = matched.projects.slice(0, 5);
    const projectLines = projectHits.length
      ? ` Matching projects: ${projectHits
          .map((project) => `${project.name} (${project.status}, ${project.completionPercentage}% complete)`)
          .join("; ")}.`
      : "";

    return `Project overview: ${summary.projects.total} total projects. Status breakdown: ${statusBits || "no project data"}.${projectLines}`;
  }

  if (/task|tasks|overdue|deadline|due/.test(normalizedMessage)) {
    const taskStatusBits = Object.entries(summary.tasks.byStatus)
      .map(([status, count]) => `${status}: ${count}`)
      .join(", ");
    const overdue = summary.tasks.overdue;
    const taskHits = matched.tasks.slice(0, 5);
    const taskLines = taskHits.length
      ? ` Relevant tasks: ${taskHits.map((task) => `${task.title} (${task.status}, ${task.priority})`).join("; ")}.`
      : "";

    return `Task overview: ${summary.tasks.total} total tasks. Status breakdown: ${taskStatusBits || "no task data"}. Overdue tasks: ${overdue}.${taskLines}`;
  }

  if (/user|team|people|member|pe/.test(normalizedMessage)) {
    const roleBits = Object.entries(summary.users.byRole)
      .map(([role, count]) => `${role}: ${count}`)
      .join(", ");
    const userHits = matched.users.slice(0, 5);
    const userLines = userHits.length
      ? ` Matching people: ${userHits.map((user) => `${user.name} (${user.role})`).join("; ")}.`
      : "";

    return `Team overview: ${summary.users.total} users total, ${summary.users.active} active. Roles: ${roleBits || "no user data"}.${userLines}`;
  }

  if (/workload|bandwidth|capacity|occupancy|load|utili[sz]ed/.test(normalizedMessage)) {
    const busiest = summary.workloads.busiest;
    const leastBusy = summary.workloads.leastBusy;
    const workloadLines = busiest
      ? ` Busiest team member: ${busiest.peName} at ${busiest.totalOccupancy}%.`
      : "";
    const freeLines = leastBusy
      ? ` Most available team member: ${leastBusy.peName} with ${leastBusy.remainingBandwidth}% free.`
      : "";

    return `Workload overview: ${summary.workloads.totalPEs} team member entries across ${summary.workloads.totalRecords} workload records, average occupancy ${summary.workloads.averageOccupancy}%.${workloadLines}${freeLines}`;
  }

  if (/support|issue|maintenance|log|ticket/.test(normalizedMessage)) {
    const supportBits = Object.entries(summary.supportLogs.byStatus)
      .map(([status, count]) => `${status}: ${count}`)
      .join(", ");
    const supportHits = matched.supportLogs.slice(0, 5);
    const supportLines = supportHits.length
      ? ` Relevant logs: ${supportHits.map((log) => `${log.issueType} (${log.status})`).join("; ")}.`
      : "";

    return `Support log overview: ${summary.supportLogs.total} logs total. Status breakdown: ${supportBits || "no support log data"}.${supportLines}`;
  }

  if (/recent|latest|new/.test(normalizedMessage)) {
    const recentProject = projects[0];
    const recentTaskLines = recentTasks
      .slice(0, 5)
      .map((task) => `${task.title} (${task.status})`)
      .join("; ");
    return `Most recent project: ${recentProject ? `${recentProject.name} (${recentProject.status})` : "none found"}. Recent tasks: ${recentTaskLines || "none found"}.`;
  }

  return `I have workspace data for ${summary.projects.total} projects, ${summary.tasks.total} tasks, ${summary.users.total} users, ${summary.supportLogs.total} support logs, and ${summary.workloads.totalRecords} workload records. Ask me about project status, task progress, workload, people, or support logs and I’ll answer from the database.`;
};

const buildPrompt = (message, snapshot) => ({
  model: "openai/gpt-4o-mini",
  messages: [
    {
      role: "system",
      content:
        "You are the HachiAi Workspace Assistant. Answer only from the provided workspace snapshot. Use exact names, counts, and statuses from the data. If the answer cannot be inferred, say what is missing instead of inventing details. Be concise, factual, and helpful.",
    },
    {
      role: "user",
      content: JSON.stringify(
        {
          question: message,
          workspaceSnapshot: snapshot,
        },
        null,
        2
      ),
    },
  ],
});

const sendSuccessResponse = (res, response, source = "fallback") => {
  res.json({ success: true, response, source });
};

const getOptionalUser = async (req) => {
  const header = req.headers.authorization || "";
  if (!header.startsWith("Bearer ")) return null;

  try {
    const decoded = jwt.verify(header.slice(7), process.env.JWT_SECRET);
    const user = await prisma.user.findUnique({
      where: { id: decoded.id },
      select: { id: true, name: true, email: true, role: true },
    });
    return user ? { ...user, _id: user.id } : null;
  } catch {
    return null;
  }
};

const sendMessage = asyncHandler(async (req, res) => {
  const { message } = req.body;

  if (!message) {
    return res.status(400).json({ success: false, message: "Message is required" });
  }

  const currentUser = await getOptionalUser(req);
  const snapshot = await buildWorkspaceSnapshot(message, currentUser);

  const workloadResponse = buildWorkloadResponse(message, snapshot);
  if (workloadResponse) {
    return sendSuccessResponse(res, workloadResponse, "database");
  }

  const dashboardResponse = buildDashboardResponse(message, snapshot);
  if (dashboardResponse) {
    return sendSuccessResponse(res, dashboardResponse, "database");
  }

  const postData = JSON.stringify(buildPrompt(message, snapshot));

  const options = {
    hostname: "openrouter.ai",
    path: "/api/v1/chat/completions",
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
      "Content-Type": "application/json",
      "Content-Length": Buffer.byteLength(postData),
    },
  };

  const reqHttps = https.request(options, (response) => {
    let data = "";

    response.on("data", (chunk) => {
      data += chunk;
    });

    response.on("end", () => {
      try {
        const jsonData = JSON.parse(data);
        const aiResponse =
          jsonData?.choices?.[0]?.message?.content ||
          jsonData?.output?.[0]?.content?.[0]?.text ||
          jsonData?.result ||
          null;

        if (!aiResponse) {
          return sendSuccessResponse(res, buildDirectAnswer(message, snapshot), "database");
        }

        sendSuccessResponse(res, aiResponse, "openrouter");
      } catch (error) {
        console.error("Error parsing response:", error, "raw response:", data);
        sendSuccessResponse(res, buildDirectAnswer(message, snapshot), "database");
      }
    });
  });

  reqHttps.on("error", (error) => {
    console.error("HTTPS request error:", error);
    sendSuccessResponse(res, buildDirectAnswer(message, snapshot), "database");
  });

  reqHttps.write(postData);
  reqHttps.end();
});

module.exports = { sendMessage };
