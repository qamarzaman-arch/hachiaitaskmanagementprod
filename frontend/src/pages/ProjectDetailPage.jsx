import React, { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Building2, Calendar, CheckSquare, Clock, FolderOpen, Plus, Users } from "lucide-react";
import AppLayout from "../components/layout/AppLayout";
import TaskModal from "../components/modals/TaskModal";
import QuickTasksModal from "../components/shared/QuickTasksModal";
import ProcessModal from "../components/modals/ProcessModal";
import ProjectTaskComposer from "../components/project/ProjectTaskComposer";
import ProjectTaskList from "../components/project/ProjectTaskList";
import ProjectWorkspaceSidebar from "../components/project/ProjectWorkspaceSidebar";
import { Avatar, LoadingScreen, ProgressBar, StatusBadge } from "../components/shared/UIComponents";
import { useAuth } from "../context/AuthContext";
import api from "../utils/api";
import { formatDate, minutesToHours } from "../utils/helpers";

export default function ProjectDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAdmin } = useAuth();

  const [projects, setProjects] = useState([]);
  const [project, setProject] = useState(null);
  const [processes, setProcesses] = useState([]);
  const [selectedProcess, setSelectedProcess] = useState(null);
  const [allTasks, setAllTasks] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [pes, setPes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editTask, setEditTask] = useState(null);
  const [taskStatusFilter, setTaskStatusFilter] = useState("");
  const [taskSearch, setTaskSearch] = useState("");
  const [quickOpen, setQuickOpen] = useState(false);
  const [processModalOpen, setProcessModalOpen] = useState(false);

  useEffect(() => {
    let isMounted = true;

    const loadWorkspace = async () => {
      setLoading(true);
      try {
        const [projectsRes, projectRes, vendorsRes, pesRes, processesRes] = await Promise.all([
          api.get("/projects"),
          api.get(`/projects/${id}`),
          api.get(`/vendors?project=${id}`).catch(() => ({ data: { vendors: [] } })),
          api.get("/users/pes").catch(() => ({ data: { pes: [] } })),
          api.get(`/processes?project=${id}`).catch(() => ({ data: { processes: [] } })),
        ]);

        if (!isMounted) return;

        setProjects(projectsRes.data.projects);
        setProject(projectRes.data.project);
        setVendors(vendorsRes.data.vendors);
        setPes(pesRes.data.pes);
        setProcesses(processesRes.data.processes || []);
      } catch {
        if (isMounted) navigate("/projects");
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadWorkspace();
    return () => {
      isMounted = false;
    };
  }, [id, navigate]);

  const loadTasks = async () => {
    try {
      const res = await api.get(`/tasks/project/${id}`);
      setAllTasks(res.data.tasks || []);
    } catch (error) {
      console.error("Failed to load tasks:", error);
      setAllTasks([]);
    }
  };

  useEffect(() => {
    loadTasks();
  }, [id]);

  if (loading) {
    return (
      <AppLayout>
        <LoadingScreen />
      </AppLayout>
    );
  }

  if (!project) return null;

  const filteredTasks = allTasks.filter((task) => {
    if (taskStatusFilter && task.status !== taskStatusFilter) return false;
    if (selectedProcess) {
      const taskProcessId = task.process?._id || task.process?.id || task.process;
      if (taskProcessId !== selectedProcess) return false;
    }
    if (taskSearch && !task.title.toLowerCase().includes(taskSearch.toLowerCase())) return false;
    return true;
  });

  const completedTasks = allTasks.filter((task) => task.status === "completed").length;
  const activeTasks = allTasks.filter((task) => task.status === "in_progress").length;
  const todoTasks = allTasks.filter((task) => task.status === "pending").length;
  const filteredCount = filteredTasks.length;
  const trackedTime = allTasks.reduce((sum, task) => sum + (task.actualTime || 0), 0);
  const completedVendors = vendors.filter((vendor) => vendor.status === "completed").length;

  const phaseCounts = allTasks.reduce((acc, task) => {
    const phase = task.projectPhase || "Unassigned";
    acc[phase] = (acc[phase] || 0) + 1;
    return acc;
  }, {});

  const handleTaskCreated = (task) => {
    setAllTasks((current) => [task, ...current]);
  };

  const handleTaskSaved = (task, mode) => {
    if (!task) return;
    if (mode === "deleted") {
      setAllTasks((current) => current.filter((item) => item._id !== task._id));
      setEditTask(null);
      return;
    }
    if (mode === "created") {
      setAllTasks((current) => [task, ...current]);
    } else {
      setAllTasks((current) => current.map((item) => (item._id === task._id ? task : item)));
    }
    setEditTask(null);
  };

  return (
    <AppLayout>
      <div className="flex-1 overflow-hidden">
        <div className="h-full flex flex-col xl:flex-row">
          <ProjectWorkspaceSidebar
            projects={projects}
            currentProjectId={project._id}
            currentProject={project}
            processes={processes}
            selectedProcess={selectedProcess}
            onProcessSelect={setSelectedProcess}
            taskCount={allTasks.length}
          />

          <section className="flex-1 overflow-y-auto">
            <div className="sticky top-0 z-10 border-b border-white/[0.06] bg-surface/92 backdrop-blur-md">
              <div className="px-6 py-5 flex items-start justify-between gap-4 flex-wrap">
                <div className="flex items-start gap-4 min-w-0">
                  <button
                    onClick={() => navigate("/projects")}
                    className="mt-1 rounded-xl border border-white/[0.08] bg-white/[0.03] p-2 text-white/45 hover:text-white hover:bg-white/[0.08] transition-colors"
                  >
                    <ArrowLeft size={15} />
                  </button>

                  <div className="min-w-0">
                    <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1 text-[11px] uppercase tracking-[0.16em] text-white/35">
                      <CheckSquare size={12} />
                      List View
                    </div>
                    <h1 className="mt-3 text-3xl font-display font-bold text-white truncate">{project.name}</h1>
                    <p className="text-sm text-white/40 mt-1">
                      {project.clientName}
                      {project.description ? ` • ${project.description}` : ""}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 flex-wrap">
                  <StatusBadge status={project.status} />
                  <Link to="/spaces" className="btn-secondary">
                    All Spaces
                  </Link>
                  <button
                    onClick={() => setProcessModalOpen(true)}
                    className="btn-primary flex items-center gap-2"
                  >
                    <Plus size={16} />
                    Add Process
                  </button>
                  <button onClick={() => setQuickOpen(true)} className="btn-quick">
                    Quick Tasks
                  </button>
                </div>
              </div>
            </div>

            <div className="p-6 space-y-6">
              <section className="rounded-3xl border border-white/[0.08] bg-white/[0.03] p-5">
                <div className="flex items-start justify-between gap-5 flex-wrap">
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 flex-1 min-w-[280px]">
                    <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4">
                      <p className="text-xs text-white/35">To Do</p>
                      <p className="mt-2 text-2xl font-display font-bold text-white">{todoTasks}</p>
                    </div>
                    <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4">
                      <p className="text-xs text-white/35">In Progress</p>
                      <p className="mt-2 text-2xl font-display font-bold text-white">{activeTasks}</p>
                    </div>
                    <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4">
                      <p className="text-xs text-white/35">Done</p>
                      <p className="mt-2 text-2xl font-display font-bold text-white">{completedTasks}</p>
                    </div>
                    <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4">
                      <p className="text-xs text-white/35">Tracked Time</p>
                      <p className="mt-2 text-2xl font-display font-bold text-white">{minutesToHours(trackedTime)}</p>
                    </div>
                  </div>

                  <div className="w-full lg:w-[320px] rounded-3xl border border-white/[0.06] bg-white/[0.02] p-5">
                    <div className="flex items-center justify-between text-xs mb-2">
                      <span className="text-white/35">Project completion</span>
                      <span className="text-white font-medium">{project.completionPercentage}%</span>
                    </div>
                    <ProgressBar value={project.completionPercentage} color={project.color} />
                    <div className="grid grid-cols-2 gap-4 mt-4 text-sm">
                      <div>
                        <p className="text-white/35 text-xs">Scope</p>
                        <p className="mt-1 text-white font-medium">{project.completedScope}/{project.totalScope}</p>
                      </div>
                      <div>
                        <p className="text-white/35 text-xs">Vendors</p>
                        <p className="mt-1 text-white font-medium">{completedVendors}/{vendors.length} complete</p>
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              <div className="grid grid-cols-1 2xl:grid-cols-[minmax(0,1fr)_360px] gap-6 items-start">
                <div className="space-y-6">
                  <div className="rounded-3xl border border-white/[0.08] bg-white/[0.03] p-5">
                    <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                      <div>
                        <h3 className="text-lg font-display font-bold text-white">Tasks</h3>
                        <p className="text-sm text-white/35 mt-1">Filter task status or search by title.</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {[
                          { value: "", label: "All" },
                          { value: "pending", label: "Open" },
                          { value: "in_progress", label: "In Progress" },
                          { value: "completed", label: "Done" },
                        ].map((filter) => (
                          <button
                            key={filter.value}
                            onClick={() => setTaskStatusFilter(filter.value)}
                            className={`px-3 py-2 rounded-full text-sm font-medium transition ${
                              taskStatusFilter === filter.value
                                ? "bg-brand-500 text-white"
                                : "bg-white/[0.04] text-white/70 hover:bg-white/[0.08]"
                            }`}
                          >
                            {filter.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="mt-4 flex items-center gap-3 flex-wrap">
                      <input
                        value={taskSearch}
                        onChange={(e) => setTaskSearch(e.target.value)}
                        placeholder="Search tasks..."
                        className="w-full min-w-[220px] bg-white/[0.05] border border-white/[0.08] rounded-xl px-4 py-2 text-sm text-white placeholder-white/40 focus:outline-none focus:border-brand-500/60"
                      />
                      <div className="rounded-3xl bg-white/[0.04] p-4 text-sm text-white/60">
                        Showing <span className="text-white font-semibold">{filteredCount}</span> of <span className="text-white font-semibold">{allTasks.length}</span> tasks
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {Object.entries(phaseCounts).map(([phase, count]) => (
                      <div key={phase} className="rounded-3xl border border-white/[0.08] bg-white/[0.03] p-4">
                        <p className="text-xs uppercase tracking-[0.2em] text-white/40">{phase}</p>
                        <p className="mt-3 text-3xl font-display font-bold text-white">{count}</p>
                        <p className="mt-1 text-sm text-white/50">Tasks in this phase</p>
                      </div>
                    ))}
                  </div>

                  <ProjectTaskComposer
                    projectId={project._id}
                    canCreate={true}
                    users={pes}
                    clientName={project.clientName}
                    ownerOfProject={project.createdBy?.name || ""}
                    onTaskCreated={handleTaskCreated}
                    processes={processes}
                    selectedProcess={selectedProcess}
                  />

                  <ProjectTaskList
                    tasks={filteredTasks}
                    canEdit
                    onEditTask={setEditTask}
                  />
                </div>

                <div className="space-y-6">
                  <section className="rounded-3xl border border-white/[0.08] bg-white/[0.03] p-5">
                    <h3 className="text-lg font-display font-bold text-white">Team</h3>
                    <p className="text-sm text-white/35 mt-1">People assigned to this project workspace.</p>
                    <div className="mt-4 space-y-3">
                      {project.assignedPEs?.length ? project.assignedPEs.map((pe) => (
                        <div key={pe._id} className="flex items-center gap-3 rounded-2xl border border-white/[0.06] bg-white/[0.02] px-4 py-3">
                          <Avatar name={pe.name} />
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-white truncate">{pe.name}</p>
                            <p className="text-xs text-white/30 truncate">{pe.email}</p>
                          </div>
                        </div>
                      )) : (
                        <p className="text-sm text-white/30">No team members assigned yet.</p>
                      )}
                    </div>
                  </section>

                  <section className="rounded-3xl border border-white/[0.08] bg-white/[0.03] p-5">
                    <h3 className="text-lg font-display font-bold text-white">Project Details</h3>
                    <div className="mt-4 space-y-3 text-sm text-white/70">
                      <div className="flex items-center gap-3">
                        <Users size={14} className="text-white/35" />
                        <span>{project.assignedPEs?.length || 0} team members assigned</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <Building2 size={14} className="text-white/35" />
                        <span>{vendors.length} vendor records linked</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <CheckSquare size={14} className="text-white/35" />
                        <span>{allTasks.length} tasks in this project</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <Clock size={14} className="text-white/35" />
                        <span>{minutesToHours(trackedTime)} tracked across tasks</span>
                      </div>
                      {project.startDate && (
                        <div className="flex items-center gap-3">
                          <Calendar size={14} className="text-white/35" />
                          <span>Started {formatDate(project.startDate)}</span>
                        </div>
                      )}
                      {project.endDate && (
                        <div className="flex items-center gap-3">
                          <Calendar size={14} className="text-white/35" />
                          <span>Due {formatDate(project.endDate)}</span>
                        </div>
                      )}
                    </div>
                  </section>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>

      <TaskModal
        isOpen={Boolean(editTask)}
        onClose={() => setEditTask(null)}
        task={editTask?._id ? editTask : null}
        onSaved={handleTaskSaved}
        fixedProjectId={project._id}
        fixedProjectClientName={project.clientName}
        fixedProjectOwnerName={project.createdBy?.name || ""}
        hideProjectField
      />
      <ProcessModal
        isOpen={processModalOpen}
        onClose={() => setProcessModalOpen(false)}
        projects={projects}
        preselectedProject={project._id}
        onSaved={(process) => {
          setProcesses((prev) => [...prev.filter((item) => item._id !== process._id), process]);
          setSelectedProcess(process._id);
        }}
      />
      <QuickTasksModal isOpen={quickOpen} onClose={() => setQuickOpen(false)} />
    </AppLayout>
  );
}
