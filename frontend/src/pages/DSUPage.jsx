import React, { useEffect, useState } from "react";
import { Calendar, Download, Filter, Search, User, CheckSquare, FolderOpen, Layers } from "lucide-react";
import ExcelJS from "exceljs";
import AppLayout from "../components/layout/AppLayout";
import { LoadingScreen, StatusBadge, PriorityBadge, TaskTypeBadge, Avatar } from "../components/shared/UIComponents";
import { useAuth } from "../context/AuthContext";
import api from "../utils/api";
import { formatDate } from "../utils/helpers";

export default function DSUPage() {
  const { isAdmin } = useAuth();
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    assignee: "",
    project: "",
    phase: "",
    priority: "",
    taskType: "",
    startDate: "",
    endDate: "",
    status: "",
  });
  const [teamMembers, setTeamMembers] = useState([]);
  const [projects, setProjects] = useState([]);
  const [phases, setPhases] = useState([]);

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      try {
        const [tasksRes, usersRes, projectsRes] = await Promise.all([
          api.get("/tasks"),
          api.get(isAdmin ? "/users" : "/users/pes"),
          api.get("/projects"),
        ]);
        setTasks(tasksRes.data.tasks || []);
        setTeamMembers(usersRes.data.users || usersRes.data.pes || []);
        setProjects(projectsRes.data.projects || []);
        // Extract unique phases
        const uniquePhases = [...new Set(tasksRes.data.tasks?.map(t => t.projectPhase).filter(Boolean))];
        setPhases(uniquePhases);
      } catch (error) {
        console.error("Failed to load data:", error);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, [isAdmin]);

  const filteredTasks = tasks.filter((task) => {
    if (filters.assignee && task.assignedTo?._id !== filters.assignee) return false;
    if (filters.project && task.project?._id !== filters.project) return false;
    if (filters.phase && task.projectPhase !== filters.phase) return false;
    if (filters.priority && task.priority !== filters.priority) return false;
    if (filters.taskType && task.taskType !== filters.taskType) return false;
    if (filters.status && task.status !== filters.status) return false;
    if (filters.startDate && task.startDate && new Date(task.startDate) < new Date(filters.startDate)) return false;
    if (filters.endDate && task.startDate && new Date(task.startDate) > new Date(filters.endDate)) return false;
    return true;
  });

  const exportToExcel = async () => {
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet("DSU Report");

    // Define columns
    worksheet.columns = [
      { header: "Task ID", key: "taskId", width: 10 },
      { header: "Title", key: "title", width: 30 },
      { header: "Description", key: "description", width: 50 },
      { header: "Assignee", key: "assignee", width: 20 },
      { header: "Project", key: "project", width: 25 },
      { header: "Process", key: "process", width: 20 },
      { header: "Phase", key: "phase", width: 15 },
      { header: "Status", key: "status", width: 10 },
      { header: "Priority", key: "priority", width: 10 },
      { header: "Task Type", key: "taskType", width: 15 },
      { header: "Start Date", key: "startDate", width: 12 },
      { header: "Due Date", key: "dueDate", width: 12 },
      { header: "Actual Due Date", key: "actualDueDate", width: 15 },
      { header: "Estimated Time (min)", key: "estimatedTime", width: 18 },
      { header: "Actual Time (min)", key: "actualTime", width: 15 },
      { header: "Completion %", key: "completionPercent", width: 12 },
      { header: "Created", key: "created", width: 12 },
      { header: "Updated", key: "updated", width: 12 },
    ];

    // Style the header row
    worksheet.getRow(1).font = { bold: true };
    worksheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFE6E6FA' }
    };

    // Add data rows
    filteredTasks.forEach(task => {
      worksheet.addRow({
        taskId: task._id,
        title: task.title,
        description: task.description,
        assignee: task.assignedTo?.name || "Unassigned",
        project: task.project?.name || "No Project",
        process: task.process?.name || "No Process",
        phase: task.projectPhase || "",
        status: task.status,
        priority: task.priority,
        taskType: task.taskType,
        startDate: task.startDate ? formatDate(task.startDate) : "",
        dueDate: task.dueDate ? formatDate(task.dueDate) : "",
        actualDueDate: task.actualDueDate ? formatDate(task.actualDueDate) : "",
        estimatedTime: task.estimatedTime || "",
        actualTime: task.actualTime || "",
        completionPercent: task.completionPercent || "",
        created: task.createdAt ? formatDate(task.createdAt) : "",
        updated: task.updatedAt ? formatDate(task.updatedAt) : "",
      });
    });

    // Generate filename and save
    const fileName = `DSU_Report_${new Date().toISOString().split('T')[0]}.xlsx`;
    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  // Group tasks by assignee, then by project, then by phase
  const groupedTasks = filteredTasks.reduce((acc, task) => {
    const assigneeId = task.assignedTo?._id || "Unassigned";
    const assigneeName = task.assignedTo?.name || "Unassigned";
    const projectId = task.project?._id || "No Project";
    const projectName = task.project?.name || "No Project";
    const phase = task.projectPhase || "No Phase";

    if (!acc[assigneeId]) acc[assigneeId] = { name: assigneeName, projects: {} };
    if (!acc[assigneeId].projects[projectId]) acc[assigneeId].projects[projectId] = { name: projectName, phases: {} };
    if (!acc[assigneeId].projects[projectId].phases[phase]) acc[assigneeId].projects[projectId].phases[phase] = [];
    acc[assigneeId].projects[projectId].phases[phase].push(task);

    return acc;
  }, {});

  if (loading) {
    return (
      <AppLayout>
        <LoadingScreen />
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="flex-1 overflow-hidden flex flex-col">
        <div className="px-6 py-4 border-b border-white/[0.06] bg-surface/80">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-display font-bold text-white">DSU Report</h1>
              <p className="text-sm text-white/40 mt-1">Filter and export task data</p>
            </div>
            <button onClick={exportToExcel} className="btn-primary">
              <Download size={15} />
              Export to Excel
            </button>
          </div>

          <div className="flex items-center gap-4 mt-4 flex-wrap">
            <div className="flex items-center gap-2">
              <User size={14} className="text-white/40" />
              <select
                className="input py-2 h-9 text-sm"
                value={filters.assignee}
                onChange={(e) => setFilters(prev => ({ ...prev, assignee: e.target.value }))}
              >
                <option className="bg-surface-50 text-white" value="">All Assignees</option>
                {teamMembers.map((member) => (
                  <option className="bg-surface-50 text-white" key={member._id} value={member._id}>{member.name}</option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <FolderOpen size={14} className="text-white/40" />
              <select
                className="input py-2 h-9 text-sm"
                value={filters.project}
                onChange={(e) => setFilters(prev => ({ ...prev, project: e.target.value }))}
              >
                <option className="bg-surface-50 text-white" value="">All Projects</option>
                {projects.map((project) => (
                  <option className="bg-surface-50 text-white" key={project._id} value={project._id}>{project.name}</option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <Layers size={14} className="text-white/40" />
              <select
                className="input py-2 h-9 text-sm"
                value={filters.phase}
                onChange={(e) => setFilters(prev => ({ ...prev, phase: e.target.value }))}
              >
                <option className="bg-surface-50 text-white" value="">All Phases</option>
                {phases.map((phase) => (
                  <option className="bg-surface-50 text-white" key={phase} value={phase}>{phase}</option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <Filter size={14} className="text-white/40" />
              <select
                className="input py-2 h-9 text-sm"
                value={filters.priority}
                onChange={(e) => setFilters(prev => ({ ...prev, priority: e.target.value }))}
              >
                <option className="bg-surface-50 text-white" value="">All Priorities</option>
                <option className="bg-surface-50 text-white" value="high">High</option>
                <option className="bg-surface-50 text-white" value="medium">Medium</option>
                <option className="bg-surface-50 text-white" value="low">Low</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <CheckSquare size={14} className="text-white/40" />
              <select
                className="input py-2 h-9 text-sm"
                value={filters.taskType}
                onChange={(e) => setFilters(prev => ({ ...prev, taskType: e.target.value }))}
              >
                <option className="bg-surface-50 text-white" value="">All Task Types</option>
                <option className="bg-surface-50 text-white" value="new_pe_work">New PE Work</option>
                <option className="bg-surface-50 text-white" value="project_work">Project Work</option>
                <option className="bg-surface-50 text-white" value="manual_validation">Manual Validation</option>
                <option className="bg-surface-50 text-white" value="support">Support</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <CheckSquare size={14} className="text-white/40" />
              <select
                className="input py-2 h-9 text-sm"
                value={filters.status}
                onChange={(e) => setFilters(prev => ({ ...prev, status: e.target.value }))}
              >
                <option className="bg-surface-50 text-white" value="">All Statuses</option>
                <option className="bg-surface-50 text-white" value="pending">Pending</option>
                <option className="bg-surface-50 text-white" value="in_progress">In Progress</option>
                <option className="bg-surface-50 text-white" value="completed">Completed</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <Calendar size={14} className="text-white/40" />
              <input
                type="date"
                className="input py-2 h-9 text-sm"
                value={filters.startDate}
                onChange={(e) => setFilters(prev => ({ ...prev, startDate: e.target.value }))}
              />
              <span className="text-white/40">to</span>
              <input
                type="date"
                className="input py-2 h-9 text-sm"
                value={filters.endDate}
                onChange={(e) => setFilters(prev => ({ ...prev, endDate: e.target.value }))}
              />
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          <div className="space-y-6">
            {Object.entries(groupedTasks).map(([assigneeId, assigneeData]) => (
              <div key={assigneeId} className="space-y-4">
                <h2 className="text-xl font-bold text-white flex items-center gap-2">
                  <User size={20} />
                  {assigneeData.name}
                </h2>
                {Object.entries(assigneeData.projects).map(([projectId, projectData]) => (
                  <div key={projectId} className="ml-6 space-y-2">
                    <h3 className="text-lg font-semibold text-white/80 flex items-center gap-2">
                      <FolderOpen size={18} />
                      {projectData.name}
                    </h3>
                    {Object.entries(projectData.phases).map(([phase, tasks]) => (
                      <div key={phase} className="ml-6 space-y-2">
                        <h4 className="text-md font-medium text-white/60 flex items-center gap-2">
                          <Layers size={16} />
                          {phase}
                        </h4>
                        <div className="ml-6 grid gap-4">
                          {tasks.map((task) => (
                            <div key={task._id} className="bg-surface-50 border border-white/[0.07] rounded-xl p-4">
                              <div className="flex items-start justify-between">
                                <div className="flex-1">
                                  <h5 className="text-lg font-medium text-white">{task.title}</h5>
                                  <p className="text-sm text-white/60 mt-1">{task.description}</p>
                                  <div className="flex items-center gap-4 mt-3">
                                    <StatusBadge status={task.status} />
                                    <PriorityBadge priority={task.priority} />
                                    <TaskTypeBadge type={task.taskType} />
                                  </div>
                                  <div className="flex items-center gap-4 mt-2 text-sm text-white/40">
                                    {task.startDate && <span>Start: {formatDate(task.startDate)}</span>}
                                    {task.dueDate && <span>Due: {formatDate(task.dueDate)}</span>}
                                    {task.actualDueDate && <span>Actual Due: {formatDate(task.actualDueDate)}</span>}
                                    {task.estimatedTime && <span>Est: {task.estimatedTime}min</span>}
                                    {task.actualTime && <span>Actual: {task.actualTime}min</span>}
                                  </div>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            ))}
            {Object.keys(groupedTasks).length === 0 && (
              <div className="text-center py-12">
                <p className="text-white/40">No tasks match the current filters</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}