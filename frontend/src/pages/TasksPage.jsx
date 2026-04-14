import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import { ArrowRight, CheckSquare, FolderOpen, Plus, Search, Calendar, User, Clock, LayoutGrid, LayoutList, CalendarDays, X, Sparkles } from "lucide-react";
import AppLayout from "../components/layout/AppLayout";
import { LoadingScreen, ProgressBar, StatusBadge, PriorityBadge, TaskTypeBadge, Avatar } from "../components/shared/UIComponents";
import TaskModal from "../components/modals/TaskModal";
import QuickTasksModal from "../components/shared/QuickTasksModal";
import { useAuth } from "../context/AuthContext";
import api from "../utils/api";

const normalizeName = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

const DEPARTMENT_LOOKUP = {
  [normalizeName("Shawkat Ahmed")]: "Sales",
  [normalizeName("Abdul Basit Shaikh")]: "RPA Engineer",
  [normalizeName("Abdurrehman Muhammadi")]: "Prompt Engineer",
  [normalizeName("Ahmed Aslam")]: "Tech Team",
  [normalizeName("Akhila Sana")]: "Finance",
  [normalizeName("Ali Imran")]: "Business Analyst",
  [normalizeName("Amna Shaur")]: "Client",
  [normalizeName("Ashar Abdullah")]: "Delivery Manager",
  [normalizeName("Ashish Preetham")]: "Marketing",
  [normalizeName("Asil Ahmed")]: "Unassigned",
  [normalizeName("Bisma Abbas")]: "Unassigned",
  [normalizeName("Chaitanya Gorle")]: "Unassigned",
  [normalizeName("Finance HACHIAI")]: "Unassigned",
  [normalizeName("Haroon Abbasi")]: "Unassigned",
  [normalizeName("Hassan Ali")]: "Unassigned",
  [normalizeName("Hassnain Raza")]: "Unassigned",
  [normalizeName("HR HachiAI")]: "Unassigned",
  [normalizeName("Husnain Ramzan")]: "Unassigned",
  [normalizeName("Ibrahim Asif")]: "Unassigned",
  [normalizeName("IT Admin HachiAI")]: "Unassigned",
  [normalizeName("Jahan Ali")]: "Unassigned",
  [normalizeName("Jayanthi Badveli")]: "Unassigned",
  [normalizeName("Lahari Penti")]: "Unassigned",
  [normalizeName("Maaz Mahmood Fazal")]: "Unassigned",
  [normalizeName("Madhu Sree Ummidi")]: "Unassigned",
  [normalizeName("Mehedi Hasan")]: "Unassigned",
  [normalizeName("Mehreen Arif")]: "Unassigned",
  [normalizeName("Mohammad Shahmeer")]: "Unassigned",
  [normalizeName("Mohammad Mashood Khan")]: "Unassigned",
  [normalizeName("Muhammad Uzair")]: "Unassigned",
  [normalizeName("Muhammad Ali")]: "Unassigned",
  [normalizeName("Muhammad Abdullah")]: "Unassigned",
  [normalizeName("Muhammad Daniyal")]: "Unassigned",
  [normalizeName("Muhammad Shaheryar Hussain")]: "Unassigned",
  [normalizeName("Muneeb Shahid")]: "Unassigned",
  [normalizeName("Muzammil Hussain")]: "Unassigned",
  [normalizeName("Nataraj Mehalingam")]: "Unassigned",
  [normalizeName("Neehar Konapala")]: "Unassigned",
  [normalizeName("Nehal Ijaz")]: "Unassigned",
  [normalizeName("Nour Altaji")]: "Unassigned",
  [normalizeName("Omar Hassan")]: "Unassigned",
  [normalizeName("Pooja Sri Kankanampati")]: "Unassigned",
  [normalizeName("Puttaiah Arugunta")]: "Unassigned",
  [normalizeName("Qamar Zaman")]: "Unassigned",
  [normalizeName("Saadullah Khan Warsi")]: "Unassigned",
  [normalizeName("Salman Noorani")]: "Unassigned",
  [normalizeName("SanaUllah Malik")]: "Unassigned",
  [normalizeName("Sanjana Balaji")]: "Unassigned",
  [normalizeName("Saundarya Jain")]: "Unassigned",
  [normalizeName("shafiq rehman")]: "Unassigned",
  [normalizeName("Shaik Neloufar")]: "Unassigned",
  [normalizeName("Shehryar Khan")]: "Unassigned",
  [normalizeName("Sai Sainatha Chittajullu")]: "Unassigned",
  [normalizeName("Talha Gillani")]: "Unassigned",
  [normalizeName("Talha Iqbal")]: "Unassigned",
  [normalizeName("Umar Wajahat")]: "Unassigned",
  [normalizeName("Vedika Maheshwari")]: "Unassigned",
  [normalizeName("yasir farooq")]: "Unassigned",
  [normalizeName("Yumna Masood")]: "Unassigned",
  [normalizeName("zeeshan ahmed")]: "Unassigned",
  [normalizeName("Zeeshan Ahmed")]: "Unassigned",
  [normalizeName("Deepa kasula")]: "Unassigned",
  [normalizeName("Akshith chenreddi")]: "Unassigned",
};

const getDepartment = (user) => DEPARTMENT_LOOKUP[normalizeName(user?.name)] || "Unassigned";

export default function TasksPage() {
  const navigate = useNavigate();
  const { isAdmin } = useAuth();
  const [projects, setProjects] = useState([]);
  const [teamMembers, setTeamMembers] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [selectedPersonId, setSelectedPersonId] = useState("");
  const [focusMode, setFocusMode] = useState("project");
  const [searchTerm, setSearchTerm] = useState("");
  const [projectSearchTerm, setProjectSearchTerm] = useState("");
  const [projectSearchQuery, setProjectSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [viewMode, setViewMode] = useState("list");
  const [editTask, setEditTask] = useState(null);
  const [dragUpdating, setDragUpdating] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);

  const buildTaskSummary = (taskList) => {
    const list = Array.isArray(taskList) ? taskList : [];
    return {
      total: list.length,
      pending: list.filter((task) => task.status === "pending").length,
      in_progress: list.filter((task) => task.status === "in_progress").length,
      completed: list.filter((task) => task.status === "completed").length,
      overdue: list.filter((task) => task.dueDate && task.status !== "completed" && new Date(task.dueDate) < new Date()).length,
    };
  };

  const getTaskAssigneeId = (task) => task.assignedTo?._id || task.assignedTo?.id || task.assignedToId || "";

  const fetchTasks = async () => {
    const { data } =
      focusMode === "project"
        ? await api.get(`/tasks/project/${selectedProjectId}`)
        : await api.get("/tasks?sortBy=position");
    const normalizedTasks = (data.tasks || []).map(task => ({
      ...task,
      project: task.project?._id || task.project,
      process: task.process?._id || task.process,
      assignedTo: task.assignedTo?._id || task.assignedTo,
    }));
    setTasks(normalizedTasks);
  };

  useEffect(() => {
    let isMounted = true;

    const loadProjects = async () => {
      setLoading(true);
      try {
        const { data } = await api.get("/projects");
        if (!isMounted) return;
        setProjects(data.projects || []);
        if (data.projects?.length) {
          setSelectedProjectId((current) => current || data.projects[0]._id);
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadProjects();
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    const loadTeamMembers = async () => {
      try {
        const endpoint = isAdmin ? "/users" : "/users/pes";
        const { data } = await api.get(endpoint);
        if (!isMounted) return;

        const members = (data.users || data.pes || []).map((member) => ({
          ...member,
          _id: member._id || member.id,
          role: member.role || "team_member",
          department: member.department || getDepartment(member),
        }));

        setTeamMembers(members);
        if (members.length) {
          setSelectedPersonId((current) => current || members[0]._id);
        }
      } catch (error) {
        console.error("Failed to load team members:", error);
        if (isMounted) setTeamMembers([]);
      }
    };

    loadTeamMembers();
    return () => {
      isMounted = false;
    };
  }, [isAdmin]);

  useEffect(() => {
    if (focusMode === "project" && !selectedProjectId) return;
    fetchTasks().catch((error) => {
      console.error("Failed to load tasks:", error);
      setTasks([]);
    });
  }, [focusMode, selectedProjectId]);

  const activeTasks = useMemo(() => {
    if (focusMode !== "people" || !selectedPersonId) return tasks;
    return tasks.filter((task) => getTaskAssigneeId(task) === selectedPersonId);
  }, [tasks, focusMode, selectedPersonId]);

  const filteredTasks = useMemo(() => {
    return activeTasks.filter((task) => {
      const matchesSearch = !searchTerm || 
        task.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        task.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        task.taskType?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        task.priority?.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesStatus = !statusFilter || task.status === statusFilter;
      const matchesType = !typeFilter || task.taskType === typeFilter;
      const matchesPriority = !priorityFilter || task.priority === priorityFilter;
      return matchesSearch && matchesStatus && matchesType && matchesPriority;
    });
  }, [activeTasks, searchTerm, statusFilter, typeFilter, priorityFilter]);

  const taskSummary = useMemo(() => {
    return buildTaskSummary(activeTasks);
  }, [activeTasks]);

  const projectsWithLiveSummary = useMemo(
    () =>
      projects.map((project) =>
        project._id === selectedProjectId ? { ...project, taskSummary } : project
      ),
    [projects, selectedProjectId, taskSummary]
  );

  const peopleWithLiveSummary = useMemo(
    () =>
      teamMembers.map((member) => {
        const memberTasks = activeTasks.filter((task) => getTaskAssigneeId(task) === member._id);
        return {
          ...member,
          taskSummary: buildTaskSummary(memberTasks),
        };
      }),
    [activeTasks, teamMembers]
  );

  const filteredProjects = useMemo(() => {
    const baseList = focusMode === "project" ? projectsWithLiveSummary : peopleWithLiveSummary;
    if (!projectSearchQuery) return baseList;
    const query = projectSearchQuery.toLowerCase();
    return baseList.filter((item) => {
      const fields = focusMode === "project"
        ? [item.name, item.clientName, item.description]
        : [item.name, item.email, item.role];
      return fields
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(query));
    });
  }, [focusMode, peopleWithLiveSummary, projectSearchQuery, projectsWithLiveSummary]);

  const selectedProject = useMemo(
    () => projectsWithLiveSummary.find((project) => project._id === selectedProjectId) || projectsWithLiveSummary[0] || null,
    [projectsWithLiveSummary, selectedProjectId]
  );

  const selectedPerson = useMemo(
    () => peopleWithLiveSummary.find((member) => member._id === selectedPersonId) || peopleWithLiveSummary[0] || null,
    [peopleWithLiveSummary, selectedPersonId]
  );

  const selectedFocus = focusMode === "project" ? selectedProject : selectedPerson;

  const boardColumns = useMemo(() => {
    const statuses = [
      { key: "pending", title: "To Do" },
      { key: "in_progress", title: "In Progress" },
      { key: "completed", title: "Done" },
    ];
    return statuses.map((column) => ({
      ...column,
      tasks: filteredTasks.filter((task) => task.status === column.key),
    }));
  }, [filteredTasks]);

  const calendarDays = useMemo(() => {
    const map = {};
    filteredTasks.forEach((task) => {
      if (!task.dueDate) return;
      const dateKey = new Date(task.dueDate).toDateString();
      map[dateKey] = map[dateKey] || [];
      map[dateKey].push(task);
    });
    return Object.entries(map).sort(([a], [b]) => new Date(a) - new Date(b));
  }, [filteredTasks]);

  const getTaskDetails = async (task) => {
    setEditTask(task);
    try {
      const { data } = await api.get(`/tasks/${task._id}`);
      const normalizedTask = {
        ...data.task,
        project: data.task.project?._id || data.task.project,
        process: data.task.process?._id || data.task.process,
        assignedTo: data.task.assignedTo?._id || data.task.assignedTo,
      };
      setEditTask(normalizedTask);
    } catch (error) {
      console.error("Failed to load task details:", error);
      setEditTask(task);
    }
  };

  const clearFilters = () => {
    setSearchTerm("");
    setStatusFilter("");
    setTypeFilter("");
    setPriorityFilter("");
  };

  const hasActiveFilters = Boolean(searchTerm || statusFilter || typeFilter || priorityFilter);
  const openSelectedProject = () => {
    if (selectedProject) navigate(`/projects/${selectedProject._id}`);
  };

  const handleFocusModeChange = (mode) => {
    setFocusMode(mode);
    setSearchTerm("");
    setProjectSearchTerm("");
    setProjectSearchQuery("");

    if (mode === "project" && !selectedProjectId && projects[0]) {
      setSelectedProjectId(projects[0]._id);
    }

    if (mode === "people" && !selectedPersonId && teamMembers[0]) {
      setSelectedPersonId(teamMembers[0]._id);
    }
  };

  const updateLocalTask = (updatedTask, mode) => {
    if (mode === "deleted") {
      setTasks((current) => current.filter((task) => task._id !== updatedTask._id));
      if (editTask?._id === updatedTask._id) setEditTask(null);
      return;
    }
    const normalizedTask = {
      ...updatedTask,
      project: updatedTask.project?._id || updatedTask.project,
      process: updatedTask.process?._id || updatedTask.process,
      assignedTo: updatedTask.assignedTo?._id || updatedTask.assignedTo,
    };
    setTasks((current) => current.map((task) => (task._id === updatedTask._id ? normalizedTask : task)));
    if (editTask?._id === updatedTask._id) setEditTask(normalizedTask);
    fetchTasks().catch((error) => {
      console.error("Failed to refresh tasks after edit:", error);
    });
  };

  const handleDragEnd = async (result) => {
    const { destination, source } = result;
    if (!destination) return;
    if (destination.droppableId === source.droppableId && destination.index === source.index) return;

    const sourceColumn = boardColumns.find((column) => column.key === source.droppableId);
    const destColumn = boardColumns.find((column) => column.key === destination.droppableId);
    if (!sourceColumn || !destColumn) return;

    const movingTask = sourceColumn.tasks[source.index];
    const sourceTasks = Array.from(sourceColumn.tasks);
    sourceTasks.splice(source.index, 1);
    const destTasks = Array.from(destColumn.tasks);
    const updatedTask = { ...movingTask, status: destination.droppableId };
    destTasks.splice(destination.index, 0, updatedTask);

    const updatedColumns = boardColumns.map((column) => {
      if (column.key === sourceColumn.key) return { ...column, tasks: sourceTasks };
      if (column.key === destColumn.key) return { ...column, tasks: destTasks };
      return column;
    });

    const nextTasks = updatedColumns.flatMap((column) =>
      column.tasks.map((task, index) => ({ ...task, status: column.key, position: index }))
    );

    setTasks(nextTasks);
    setDragUpdating(true);
    try {
      await api.put("/tasks/reorder", {
        tasks: nextTasks.map(({ _id, position, status }) => ({ _id, position, status })),
      });
      await fetchTasks();
    } catch (error) {
      console.error("Failed to save task order:", error);
      try {
        await fetchTasks();
      } catch (fetchError) {
        console.error("Failed to reload tasks after reorder error:", fetchError);
      }
    } finally {
      setDragUpdating(false);
    }
  };

  if (loading) {
    return (
      <AppLayout>
        <LoadingScreen />
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="flex-1 overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 z-10 bg-surface/95 backdrop-blur-sm border-b border-white/[0.06]">
          <div className="px-6 py-4">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-2xl font-display font-bold text-white">Tasks</h1>
              </div>
              <div className="flex items-center gap-2">
                {focusMode === "project" && selectedProject && (
                  <button
                    onClick={() => navigate(`/projects/${selectedProject._id}`)}
                    className="btn-primary flex items-center gap-2"
                  >
                    <Plus size={16} />
                    New Task
                  </button>
                )}
                <button type="button" className="btn-quick" onClick={() => setQuickOpen(true)}>
                  Quick Tasks
                </button>
              </div>
            </div>

            {/* Filters and Search */}
            <div className="grid gap-4 mt-6 xl:grid-cols-[minmax(0,1fr)_320px]">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2 flex-1 min-w-[240px] rounded-2xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5">
                  <Search size={16} className="text-white/40 flex-shrink-0" />
                  <input
                    type="text"
                    placeholder="Search title, description, priority, or type..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="flex-1 bg-transparent text-sm text-white placeholder-white/40 focus:outline-none"
                  />
                </div>
                <button
                  onClick={() => setViewMode("list")}
                  className={`px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                    viewMode === "list" ? "bg-brand-500 text-white" : "text-white/50 hover:text-white hover:bg-white/[0.05]"
                  }`}
                >
                  <LayoutList size={16} className="inline-block mr-2" /> List
                </button>
                <button
                  onClick={() => setViewMode("board")}
                  className={`px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                    viewMode === "board" ? "bg-brand-500 text-white" : "text-white/50 hover:text-white hover:bg-white/[0.05]"
                  }`}
                >
                  <LayoutGrid size={16} className="inline-block mr-2" /> Board
                </button>
                <button
                  onClick={() => setViewMode("calendar")}
                  className={`px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                    viewMode === "calendar" ? "bg-brand-500 text-white" : "text-white/50 hover:text-white hover:bg-white/[0.05]"
                  }`}
                >
                  <CalendarDays size={16} className="inline-block mr-2" /> Calendar
                </button>
                {hasActiveFilters && (
                  <button
                    onClick={clearFilters}
                    className="px-3 py-2 rounded-lg text-sm font-medium text-white/60 hover:text-white hover:bg-white/[0.05] inline-flex items-center gap-2"
                  >
                    <X size={14} />
                    Clear filters
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 justify-end">
                {[
                  { value: "", label: "All Status" },
                  { value: "pending", label: "To Do" },
                  { value: "in_progress", label: "In Progress" },
                  { value: "completed", label: "Completed" },
                ].map((status) => (
                  <button
                    key={status.value}
                    onClick={() => setStatusFilter(status.value)}
                    className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                      statusFilter === status.value
                        ? "bg-brand-500 text-white shadow-sm"
                        : "text-white/60 hover:text-white hover:bg-white/[0.05]"
                    }`}
                  >
                    {status.label}
                  </button>
                ))}
                <button
                  onClick={() => setTypeFilter(typeFilter === "" ? "new_pe_work" : "")}
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                    typeFilter ? "bg-brand-500 text-white" : "text-white/60 hover:text-white hover:bg-white/[0.05]"
                  }`}
                >
                  Type: {typeFilter || "All"}
                </button>
                <button
                  onClick={() => setPriorityFilter(priorityFilter === "" ? "high" : "")}
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                    priorityFilter ? "bg-brand-500 text-white" : "text-white/60 hover:text-white hover:bg-white/[0.05]"
                  }`}
                >
                  Priority: {priorityFilter || "All"}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="p-6">
          <div className="grid grid-cols-1 xl:grid-cols-[320px_minmax(0,1fr)] gap-6">
            {/* Focus Sidebar */}
            <div className="bg-white/[0.02] border border-white/[0.06] rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-white/[0.06]">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-brand-300">
                      <Sparkles size={14} />
                      <span className="text-[11px] uppercase tracking-[0.22em]">
                        {focusMode === "project" ? "Project focus" : "People focus"}
                      </span>
                    </div>
                    <h2 className="text-lg font-display font-bold text-white mt-2">
                      {focusMode === "project" ? "Projects" : "People"}
                    </h2>
                    <p className="text-sm text-white/35 mt-1">
                      {focusMode === "project"
                        ? "Select a project to quickly jump into its task flow"
                        : "Select a person to view their workload and tasks"}
                    </p>
                  </div>
                  <div className="inline-flex rounded-full border border-white/[0.08] bg-white/[0.03] p-1 text-xs">
                    <button
                      type="button"
                      onClick={() => handleFocusModeChange("project")}
                      className={`rounded-full px-3 py-1.5 font-medium transition ${
                        focusMode === "project" ? "bg-brand-500 text-white" : "text-white/55 hover:text-white"
                      }`}
                    >
                      By Project
                    </button>
                    <button
                      type="button"
                      onClick={() => handleFocusModeChange("people")}
                      className={`rounded-full px-3 py-1.5 font-medium transition ${
                        focusMode === "people" ? "bg-brand-500 text-white" : "text-white/55 hover:text-white"
                      }`}
                    >
                      By People
                    </button>
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-2">
                  <div className="flex items-center gap-2 flex-1 bg-white/[0.04] border border-white/[0.08] rounded-lg px-3 py-2">
                    <Search size={16} className="text-white/40" />
                    <input
                      value={projectSearchTerm}
                      onChange={(e) => {
                        setProjectSearchTerm(e.target.value);
                        setProjectSearchQuery(e.target.value.trim());
                      }}
                      type="text"
                      placeholder={focusMode === "project" ? "Search projects..." : "Search people..."}
                      className="flex-1 bg-transparent text-sm text-white placeholder-white/40 focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setProjectSearchQuery(projectSearchTerm.trim())}
                    className="btn-secondary px-3 py-2 text-sm"
                  >
                    Search
                  </button>
                </div>
                {projectSearchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setProjectSearchTerm("");
                      setProjectSearchQuery("");
                    }}
                    className="mt-3 text-xs text-white/50 hover:text-white"
                  >
                    Clear search
                  </button>
                )}
              </div>
              <div className="p-3 space-y-2 max-h-[70vh] overflow-y-auto">
                {filteredProjects.map((item) => {
                  const isSelected =
                    focusMode === "project"
                      ? selectedProjectId === item._id
                      : selectedPersonId === item._id;

                  return (
                    <button
                      key={item._id}
                      onClick={() => (focusMode === "project" ? setSelectedProjectId(item._id) : setSelectedPersonId(item._id))}
                      className={`w-full text-left p-3 rounded-2xl transition-all border ${
                        isSelected
                          ? "bg-brand-500/20 border-brand-500/30"
                          : "border-transparent hover:bg-white/[0.05] hover:border-white/[0.06]"
                      }`}
                    >
                      {focusMode === "project" ? (
                        <>
                          <div className="flex items-center gap-3">
                            <div
                              className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                              style={{ background: `${item.color}20` }}
                            >
                              <FolderOpen size={14} style={{ color: item.color }} />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="font-medium text-white text-sm truncate">{item.name}</p>
                              <p className="text-xs text-white/50 truncate">{item.clientName}</p>
                            </div>
                          </div>
                          <div className="mt-2 flex items-center justify-between text-xs">
                            <span className="text-white/60">{item.taskSummary?.total || 0} tasks</span>
                            <div className="flex items-center gap-1">
                              <span className="rounded-full bg-white/[0.05] px-2 py-0.5 text-white/60">
                                {item.taskSummary?.pending || 0} to do
                              </span>
                              <span className="rounded-full bg-green-500/10 px-2 py-0.5 text-green-300">
                                {item.taskSummary?.completed || 0} done
                              </span>
                            </div>
                          </div>
                          <div className="mt-3">
                            <ProgressBar
                              value={item.taskSummary?.total ? Math.round(((item.taskSummary?.completed || 0) / item.taskSummary.total) * 100) : 0}
                              color={item.color || "#3d5aff"}
                            />
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="flex items-center gap-3">
                            <Avatar name={item.name} size="md" />
                            <div className="min-w-0 flex-1">
                              <p className="font-medium text-white text-sm truncate">{item.name}</p>
                              <p className="text-xs text-white/50 truncate">{item.email}</p>
                            </div>
                          </div>
                          <div className="mt-2 flex items-center justify-between text-xs">
                            <span className="text-white/60">{item.taskSummary?.total || 0} tasks</span>
                            <span className="rounded-full bg-brand-500/10 px-2 py-0.5 text-brand-200 capitalize">
                              {item.department || "Unassigned"}
                            </span>
                          </div>
                          <div className="mt-3 grid grid-cols-3 gap-2 text-[10px] text-white/55">
                            <div className="rounded-xl bg-white/[0.04] px-2 py-2 text-center">
                              <div className="font-semibold text-white">{item.taskSummary?.pending || 0}</div>
                              <div>To Do</div>
                            </div>
                            <div className="rounded-xl bg-white/[0.04] px-2 py-2 text-center">
                              <div className="font-semibold text-white">{item.taskSummary?.in_progress || 0}</div>
                              <div>Active</div>
                            </div>
                            <div className="rounded-xl bg-white/[0.04] px-2 py-2 text-center">
                              <div className="font-semibold text-white">{item.taskSummary?.completed || 0}</div>
                              <div>Done</div>
                            </div>
                          </div>
                        </>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Tasks Area */}
            <div className="space-y-6">
              {selectedFocus ? (
                <>
                  {/* Focus Header */}
                  <div className="bg-gradient-to-r from-brand-500/10 to-brand-600/10 border border-brand-500/20 rounded-xl p-6">
                    <div className="flex items-center justify-between gap-4 flex-wrap">
                      <div className="flex items-center gap-4 min-w-0">
                        {focusMode === "project" ? (
                          <div
                            className="w-12 h-12 rounded-xl flex items-center justify-center"
                            style={{ background: `${selectedProject?.color || "#3d5aff"}20` }}
                          >
                            <FolderOpen size={20} style={{ color: selectedProject?.color || "#3d5aff" }} />
                          </div>
                        ) : (
                          <Avatar name={selectedPerson?.name} size="lg" />
                        )}
                        <div>
                          <h2 className="text-xl font-display font-bold text-white">
                            {focusMode === "project" ? selectedProject?.name : selectedPerson?.name}
                          </h2>
                          <p className="text-sm text-white/70">
                            {focusMode === "project" ? selectedProject?.clientName : selectedPerson?.email}
                          </p>
                          {focusMode === "people" && (
                            <div className="mt-2 inline-flex rounded-full bg-brand-500/10 px-2.5 py-1 text-[11px] font-medium text-brand-200">
                              {selectedPerson?.department || "Unassigned"}
                            </div>
                          )}
                          <div className="mt-2 flex flex-wrap gap-2 items-center text-xs text-white/50">
                            <span>{taskSummary.total} tasks</span>
                            <span>&middot;</span>
                            <span>{taskSummary.completed} done</span>
                            <span>&middot;</span>
                            <span>{taskSummary.in_progress} in progress</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        {focusMode === "project" && selectedProject && (
                          <button
                            onClick={() => navigate(`/projects/${selectedProject._id}`)}
                            className="btn-primary flex items-center gap-2"
                          >
                            <FolderOpen size={16} />
                            Open Project
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
                      <div>
                        <div className="flex items-center justify-between text-xs text-white/50 mb-2">
                          <span>{focusMode === "project" ? "Project progress" : "People workload"}</span>
                          <span>
                            {taskSummary.total
                              ? Math.round((taskSummary.completed / taskSummary.total) * 100)
                              : 0}% complete
                          </span>
                        </div>
                        <ProgressBar
                          value={taskSummary.total
                            ? Math.round((taskSummary.completed / taskSummary.total) * 100)
                            : 0}
                          color={focusMode === "project" ? (selectedProject?.color || "#3d5aff") : "#3d5aff"}
                        />
                      </div>
                      <div className="rounded-2xl border border-white/[0.06] bg-black/10 p-4">
                        <p className="text-[11px] uppercase tracking-[0.2em] text-white/35">
                          {focusMode === "project" ? "Project note" : "People note"}
                        </p>
                          <p className="mt-2 text-sm text-white/70 leading-6">
                          {focusMode === "project"
                            ? (selectedProject?.description || "A focused workspace for tracking tasks, progress, and delivery.")
                            : `${selectedPerson?.department || "Team member"} workload is based on currently assigned tasks and updates live as tasks move.`}
                        </p>
                      </div>
                    </div>

                  </div>

                  {viewMode === "board" ? (
                    <div className="space-y-5">
                      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                        <div className="rounded-2xl border border-red-500/20 bg-red-500/10 p-4">
                          <p className="text-[11px] uppercase tracking-[0.2em] text-red-200/70">Overdue</p>
                          <div className="mt-2 flex items-end justify-between gap-3">
                            <div>
                              <p className="text-3xl font-display font-bold text-white">{taskSummary.overdue}</p>
                              <p className="text-xs text-white/45 mt-1">Tasks past due date</p>
                            </div>
                            <Clock size={20} className="text-red-300" />
                          </div>
                        </div>
                        <div className="rounded-2xl border border-white/[0.06] bg-white/[0.03] p-4">
                          <p className="text-[11px] uppercase tracking-[0.2em] text-white/35">To Do</p>
                          <p className="mt-2 text-3xl font-display font-bold text-white">{taskSummary.pending}</p>
                          <p className="text-xs text-white/45 mt-1">Waiting to start</p>
                        </div>
                        <div className="rounded-2xl border border-white/[0.06] bg-brand-500/10 p-4">
                          <p className="text-[11px] uppercase tracking-[0.2em] text-brand-200">In Progress</p>
                          <p className="mt-2 text-3xl font-display font-bold text-white">{taskSummary.in_progress}</p>
                          <p className="text-xs text-white/45 mt-1">Actively being worked on</p>
                        </div>
                        <div className="rounded-2xl border border-white/[0.06] bg-green-500/10 p-4">
                          <p className="text-[11px] uppercase tracking-[0.2em] text-green-200/70">Completed</p>
                          <p className="mt-2 text-3xl font-display font-bold text-white">{taskSummary.completed}</p>
                          <p className="text-xs text-white/45 mt-1">Already delivered</p>
                        </div>
                      </div>

                      <DragDropContext onDragEnd={handleDragEnd}>
                        <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
                          {boardColumns.map((column) => (
                            <Droppable key={column.key} droppableId={column.key}>
                              {(provided, snapshot) => (
                                <div
                                  ref={provided.innerRef}
                                  {...provided.droppableProps}
                                  className={`bg-white/[0.02] border ${snapshot.isDraggingOver ? "border-brand-400/40" : "border-white/[0.06]"} rounded-2xl p-4 transition-all`}
                                >
                                  <div className="flex items-center justify-between mb-4">
                                    <div>
                                      <h3 className="text-sm font-semibold text-white">{column.title}</h3>
                                      <p className="text-xs text-white/50">{column.tasks.length} tasks</p>
                                    </div>
                                    <span className="rounded-full px-2 py-1 text-[11px] bg-white/[0.05] text-white/60">{column.tasks.length}</span>
                                  </div>
                                  <div className="space-y-3 min-h-[120px]">
                                    {column.tasks.map((task, index) => (
                                      <Draggable key={task._id} draggableId={task._id} index={index}>
                                        {(provided, dragging) => (
                                          <div
                                            ref={provided.innerRef}
                                            {...provided.draggableProps}
                                            {...provided.dragHandleProps}
                                            onClick={() => getTaskDetails(task)}
                                            className={`rounded-2xl border border-white/[0.06] bg-surface-50 p-4 hover:border-brand-400 transition-colors cursor-pointer ${dragging.isDragging ? "bg-brand-500/10 shadow-lg" : ""}`}
                                          >
                                            <div className="flex items-start gap-3">
                                              <div className="flex-1 min-w-0">
                                                <div className="flex items-center gap-2 mb-2 flex-wrap">
                                                  <StatusBadge status={task.status} />
                                                  <TaskTypeBadge type={task.taskType} />
                                                </div>
                                                <p className="font-medium text-white truncate">{task.title}</p>
                                                {task.assignedTo && <p className="text-xs text-white/50 mt-1">{task.assignedTo.name}</p>}
                                              </div>
                                            </div>
                                            <div className="mt-3 flex items-center justify-between gap-2 text-xs text-white/50">
                                              <span>{task.dueDate ? new Date(task.dueDate).toLocaleDateString() : "No due date"}</span>
                                              <PriorityBadge priority={task.priority} />
                                            </div>
                                          </div>
                                        )}
                                      </Draggable>
                                    ))}
                                    {provided.placeholder}
                                    {!column.tasks.length && (
                                      <div className="rounded-2xl border border-dashed border-white/[0.08] bg-white/[0.01] p-4 text-center text-sm text-white/40">
                                        No tasks in this column.
                                      </div>
                                    )}
                                  </div>
                                </div>
                              )}
                            </Droppable>
                          ))}
                        </div>
                        {dragUpdating && (
                          <div className="mt-4 text-sm text-white/60">Saving board order...</div>
                        )}
                      </DragDropContext>
                    </div>
                  ) : viewMode === "calendar" ? (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                      {calendarDays.length ? calendarDays.map(([day, tasksOnDay]) => (
                        <div key={day} className="bg-white/[0.02] border border-white/[0.06] rounded-2xl p-5">
                          <div className="flex items-center justify-between mb-4">
                            <div>
                              <p className="text-sm text-white/50">{new Date(day).toLocaleDateString(undefined, { weekday: "long" })}</p>
                              <h3 className="text-lg font-semibold text-white">{new Date(day).toLocaleDateString()}</h3>
                            </div>
                            <span className="rounded-full bg-brand-500/15 px-2 py-1 text-xs text-brand-200">{tasksOnDay.length} tasks</span>
                          </div>
                          <div className="space-y-3">
                            {tasksOnDay.map((task) => (
                              <div key={task._id} className="rounded-2xl border border-white/[0.06] bg-surface-50 p-4">
                                <div className="flex items-start justify-between gap-3">
                                  <div className="min-w-0">
                                    <p className="font-medium text-white truncate">{task.title}</p>
                                    <p className="text-xs text-white/50 mt-1">{task.assignedTo?.name || "Unassigned"}</p>
                                  </div>
                                  <PriorityBadge priority={task.priority} />
                                </div>
                                <div className="mt-3 flex items-center gap-2 flex-wrap text-xs text-white/50">
                                  <StatusBadge status={task.status} />
                                  <TaskTypeBadge type={task.taskType} />
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )) : (
                        <div className="bg-white/[0.02] border border-white/[0.06] rounded-2xl p-8 text-center text-white/50">
                          No tasks with due dates yet.
                        </div>
                      )}
                    </div>
                      ) : (
                        <div className="bg-white/[0.02] border border-white/[0.06] rounded-xl overflow-hidden">
                          <div className="px-6 py-4 border-b border-white/[0.06]">
                            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                              <div>
                                <h3 className="font-semibold text-white">Tasks</h3>
                                <p className="text-sm text-white/60 mt-1">
                                  {filteredTasks.length} of {tasks.length} tasks
                                  {searchTerm && ` matching "${searchTerm}"`}
                                  {statusFilter && ` with status "${statusFilter === 'pending' ? 'To Do' : statusFilter === 'in_progress' ? 'In Progress' : 'Completed'}"`}
                                </p>
                              </div>
                              <div className="flex items-center gap-2 flex-wrap">
                                {typeFilter && <span className="badge bg-brand-500/15 text-brand-300 border border-brand-500/20">Type: {typeFilter}</span>}
                                {priorityFilter && <span className="badge bg-brand-500/15 text-brand-300 border border-brand-500/20">Priority: {priorityFilter}</span>}
                                {hasActiveFilters && (
                                  <button
                                    onClick={clearFilters}
                                    className="badge bg-white/[0.06] text-white/70 border border-white/[0.08] hover:bg-white/[0.1]"
                                  >
                                    Clear all
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>

                          {filteredTasks.length > 0 ? (
                        <div className="divide-y divide-white/[0.06]">
                          {filteredTasks.map((task) => (
                            <div
                              key={task._id}
                              onClick={() => getTaskDetails(task)}
                              className="p-4 hover:bg-white/[0.02] transition-colors cursor-pointer"
                            >
                              <div className="flex items-start justify-between gap-4">
                                <div className="flex-1 min-w-0">
                                  <div className="flex flex-wrap items-center gap-2 mb-2">
                                    <StatusBadge status={task.status} />
                                    <TaskTypeBadge type={task.taskType} />
                                    <PriorityBadge priority={task.priority} />
                                  </div>
                                  <h4 className="font-medium text-white truncate">{task.title}</h4>
                                  {task.description && (
                                    <p className="text-sm text-white/60 mt-2 line-clamp-2">{task.description}</p>
                                  )}
                                  <div className="mt-3 flex flex-wrap gap-3 text-xs text-white/50">
                                    {task.assignedTo && (
                                      <span className="inline-flex items-center gap-1">
                                        <User size={12} />{task.assignedTo.name}
                                      </span>
                                    )}
                                    {task.dueDate && (
                                      <span className="inline-flex items-center gap-1">
                                        <Calendar size={12} />{new Date(task.dueDate).toLocaleDateString()}
                                      </span>
                                    )}
                                    {task.estimatedTime ? (
                                      <span className="inline-flex items-center gap-1">
                                        <Clock size={12} />{Math.ceil(task.estimatedTime / 60)}h est.
                                      </span>
                                    ) : null}
                                  </div>
                                </div>
                                
                                <div className="flex items-center gap-4">
                                  {/* Counters Segment */}
                                  <div className="flex items-center gap-2">
                                    {task.dueDateChangeCount > 0 && (
                                      <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-gradient-to-br from-brand-500/20 to-purple-500/20 border border-brand-500/30 shadow-[0_0_10px_rgba(99,102,241,0.15)] transition-all hover:shadow-[0_0_15px_rgba(99,102,241,0.3)]">
                                        <div className="flex flex-col items-end">
                                          <div className="text-[10px] uppercase tracking-wider text-brand-200/80 leading-tight">Date Changes</div>
                                        </div>
                                        <div className="text-xl font-display font-bold text-white tracking-tight">{task.dueDateChangeCount}</div>
                                      </div>
                                    )}
                                    {task.spillOverDays > 0 && (
                                      <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-gradient-to-br from-red-500/20 to-orange-500/20 border border-red-500/30 shadow-[0_0_10px_rgba(239,68,68,0.15)] transition-all hover:shadow-[0_0_15px_rgba(239,68,68,0.3)]">
                                        <div className="flex flex-col items-end">
                                          <div className="text-[10px] uppercase tracking-wider text-red-200/80 leading-tight">Spill Over</div>
                                        </div>
                                        <div className="text-xl font-display font-bold text-white tracking-tight">{task.spillOverDays}<span className="text-[10px] ml-0.5 text-red-200/60 font-normal tracking-normal">d</span></div>
                                      </div>
                                    )}
                                  </div>

                                  <button
                                    onClick={(e) => { e.stopPropagation(); getTaskDetails(task); }}
                                    className="p-2 rounded-lg hover:bg-white/[0.05] text-white/40 hover:text-white transition-colors"
                                  >
                                    <ArrowRight size={16} />
                                  </button>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                          ) : (
                        <div className="p-8">
                          <div className="mx-auto max-w-lg rounded-[2rem] border border-white/[0.08] bg-white/[0.03] p-8 text-center shadow-[0_24px_70px_rgba(0,0,0,0.28)]">
                            <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-white/[0.06] text-white/50">
                              <Sparkles size={28} />
                            </div>
                            <h4 className="text-xl font-display font-bold text-white">
                              {tasks.length === 0 ? "No tasks yet" : "No tasks match your filters"}
                            </h4>
                            <p className="mt-2 text-sm leading-6 text-white/45">
                              {tasks.length === 0
                                ? "This project is ready for work. Open the workspace and create the first task to get moving."
                                : "Try a broader search or clear your filters to bring tasks back into view."
                              }
                            </p>
                            <div className="mt-6 flex items-center justify-center gap-3 flex-wrap">
                              {tasks.length === 0 ? (
                                <button onClick={openSelectedProject} className="btn-primary">
                                  Go to Project Workspace
                                </button>
                              ) : (
                                <>
                                  <button onClick={clearFilters} className="btn-primary">
                                    Clear Filters
                                  </button>
                                  <button onClick={() => setViewMode("board")} className="btn-secondary">
                                    Switch to Board
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <div className="mx-auto max-w-lg rounded-[2rem] border border-white/[0.08] bg-white/[0.03] p-8 text-center shadow-[0_24px_70px_rgba(0,0,0,0.28)]">
                  <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-500/15 text-brand-300">
                    <CheckSquare size={28} />
                  </div>
                  <h3 className="text-xl font-display font-bold text-white">
                    {focusMode === "project" ? "Select a project" : "Select a person"}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-white/45">
                    {focusMode === "project"
                      ? "Pick a project from the sidebar to inspect its tasks, statuses, and progress in one place."
                      : "Pick a person from the sidebar to inspect their workload and assigned tasks."}
                  </p>
                  <button
                    onClick={() => {
                      if (!filteredProjects[0]) return;
                      if (focusMode === "project") setSelectedProjectId(filteredProjects[0]._id);
                      else setSelectedPersonId(filteredProjects[0]._id);
                    }}
                    className="btn-primary mx-auto mt-6"
                  >
                    {focusMode === "project" ? "Open first project" : "Open first person"}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      <TaskModal
        isOpen={Boolean(editTask)}
        onClose={() => setEditTask(null)}
        task={editTask}
        onSaved={updateLocalTask}
      />
      <QuickTasksModal isOpen={quickOpen} onClose={() => setQuickOpen(false)} />
    </AppLayout>
  );
}

