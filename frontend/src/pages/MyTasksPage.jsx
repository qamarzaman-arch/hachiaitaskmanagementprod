import React, { useEffect, useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  CheckSquare, Clock, AlertTriangle, Zap, Calendar,
  Search, Filter, TrendingUp, Target, Star, Play,
  CheckCircle2, Circle, Timer, ArrowRight,
} from "lucide-react";
import { format, isToday, isTomorrow, isThisWeek, isPast, parseISO } from "date-fns";
import AppLayout from "../components/layout/AppLayout";
import TopBar from "../components/layout/TopBar";
import TaskModal from "../components/modals/TaskModal";
import { PriorityBadge, StatusBadge, ProgressBar, LoadingScreen, Avatar } from "../components/shared/UIComponents";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import api from "../utils/api";
import { formatDate, minutesToHours, truncate } from "../utils/helpers";

const PRIORITY_ORDER = { high: 0, medium: 1, low: 2 };

const getDueLabel = (dueDate, status) => {
  if (!dueDate || status === "completed") return null;
  const d = parseISO(dueDate);
  if (isPast(d) && !isToday(d)) return { label: "Overdue", color: "#ff4d6d", bg: "bg-red-500/15 text-red-400" };
  if (isToday(d)) return { label: "Due Today", color: "#ffd166", bg: "bg-yellow-500/15 text-yellow-400" };
  if (isTomorrow(d)) return { label: "Tomorrow", color: "#f77f00", bg: "bg-orange-500/15 text-orange-400" };
  if (isThisWeek(d)) return { label: "This Week", color: "#3d5aff", bg: "bg-blue-500/15 text-blue-400" };
  return null;
};

export default function MyTasksPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editTask, setEditTask] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [groupBy, setGroupBy] = useState("status"); // status | priority | project | due
  const [completingId, setCompletingId] = useState(null);

  const fetchTasks = async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/tasks?limit=200");
      setTasks(data.tasks || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchTasks(); }, []);

  // Stats
  const myTasks = useMemo(() =>
    tasks.filter((t) => t.assignedTo?._id === (user?._id || user?.id)),
    [tasks, user]
  );

  const filteredTasks = useMemo(() => {
    let list = myTasks;
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      list = list.filter((t) => t.title?.toLowerCase().includes(q) || t.project?.name?.toLowerCase().includes(q));
    }
    if (statusFilter) list = list.filter((t) => t.status === statusFilter);
    if (priorityFilter) list = list.filter((t) => t.priority === priorityFilter);
    return list;
  }, [myTasks, searchTerm, statusFilter, priorityFilter]);

  // Group tasks
  const groups = useMemo(() => {
    const map = {};
    const addToGroup = (key, label, color, task) => {
      if (!map[key]) map[key] = { key, label, color, tasks: [] };
      map[key].tasks.push(task);
    };

    filteredTasks.forEach((task) => {
      if (groupBy === "status") {
        const cfg = {
          in_progress: { label: "In Progress", color: "#3d5aff" },
          pending: { label: "Pending", color: "#8b90a7" },
          completed: { label: "Completed", color: "#06d6a0" },
        }[task.status] || { label: task.status, color: "#8b90a7" };
        addToGroup(task.status, cfg.label, cfg.color, task);
      } else if (groupBy === "priority") {
        const cfg = {
          high: { label: "High Priority", color: "#ff4d6d" },
          medium: { label: "Medium Priority", color: "#ffd166" },
          low: { label: "Low Priority", color: "#06d6a0" },
        }[task.priority] || { label: "No Priority", color: "#8b90a7" };
        addToGroup(task.priority, cfg.label, cfg.color, task);
      } else if (groupBy === "project") {
        const key = task.project?._id || "none";
        addToGroup(key, task.project?.name || "No Project", task.project?.color || "#8b90a7", task);
      } else if (groupBy === "due") {
        const dueLabel = getDueLabel(task.dueDate, task.status);
        const key = dueLabel?.label || "No Due Date";
        const color = dueLabel?.color || "#8b90a7";
        addToGroup(key, key, color, task);
      }
    });

    // Sort groups by priority order
    return Object.values(map).sort((a, b) => {
      if (groupBy === "priority") {
        return (PRIORITY_ORDER[a.key] ?? 99) - (PRIORITY_ORDER[b.key] ?? 99);
      }
      if (groupBy === "status") {
        const order = { in_progress: 0, pending: 1, completed: 2 };
        return (order[a.key] ?? 99) - (order[b.key] ?? 99);
      }
      return 0;
    });
  }, [filteredTasks, groupBy]);

  const quickComplete = async (task) => {
    if (task.status === "completed") return;
    setCompletingId(task._id);
    try {
      await api.put(`/tasks/${task._id}`, { status: "completed", completionPercent: 100 });
      setTasks((prev) => prev.map((t) => t._id === task._id ? { ...t, status: "completed", completionPercent: 100 } : t));
      toast("Task completed!", "success");
    } catch (e) {
      toast("Failed to update", "error");
    } finally {
      setCompletingId(null);
    }
  };

  const stats = {
    total: myTasks.length,
    completed: myTasks.filter((t) => t.status === "completed").length,
    inProgress: myTasks.filter((t) => t.status === "in_progress").length,
    overdue: myTasks.filter((t) => t.status !== "completed" && t.dueDate && isPast(parseISO(t.dueDate))).length,
    dueToday: myTasks.filter((t) => t.status !== "completed" && t.dueDate && isToday(parseISO(t.dueDate))).length,
  };
  const completionRate = stats.total > 0 ? Math.round((stats.completed / stats.total) * 100) : 0;

  const stagger = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.04 } } };
  const item = { hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0 } };

  if (loading) return <AppLayout><TopBar title="My Tasks" /><LoadingScreen /></AppLayout>;

  return (
    <AppLayout>
      <TopBar title="My Tasks" onNewClick={() => { setEditTask(null); setModalOpen(true); }} newLabel="New Task" />
      <div className="flex-1 overflow-hidden flex flex-col">
        {/* Toolbar */}
        <div className="px-6 py-3 border-b border-white/[0.06] bg-surface/80 flex items-center gap-3 flex-wrap">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/30" />
            <input type="text" placeholder="Search tasks..." value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="input pl-9 py-1.5 h-8 text-xs max-w-[180px]" />
          </div>
          <select className="input py-1.5 h-8 text-xs appearance-none max-w-[130px]"
            value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All Status</option>
            <option value="pending" className="bg-surface-50">Pending</option>
            <option value="in_progress" className="bg-surface-50">In Progress</option>
            <option value="completed" className="bg-surface-50">Completed</option>
          </select>
          <select className="input py-1.5 h-8 text-xs appearance-none max-w-[130px]"
            value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)}>
            <option value="">All Priority</option>
            <option value="high" className="bg-surface-50">High</option>
            <option value="medium" className="bg-surface-50">Medium</option>
            <option value="low" className="bg-surface-50">Low</option>
          </select>

          <div className="flex-1" />

          {/* Group by */}
          <div className="flex items-center gap-1 text-xs text-white/40 mr-1">Group:</div>
          <div className="flex items-center gap-1 bg-white/[0.03] border border-white/[0.06] rounded-lg p-0.5">
            {[
              { id: "status", label: "Status" },
              { id: "priority", label: "Priority" },
              { id: "project", label: "Project" },
              { id: "due", label: "Due" },
            ].map((g) => (
              <button key={g.id} onClick={() => setGroupBy(g.id)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${groupBy === g.id ? "bg-white/[0.1] text-white" : "text-white/40 hover:text-white"}`}>
                {g.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {/* Personal Summary */}
          <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
            className="mb-6 p-5 rounded-2xl bg-gradient-to-r from-brand-500/15 via-brand-600/8 to-transparent border border-brand-500/15">
            <div className="flex items-center gap-4 flex-wrap">
              <div className="flex items-center gap-3">
                <Avatar name={user?.name} size="lg" />
                <div>
                  <h2 className="font-display font-bold text-white">{user?.name}</h2>
                  <p className="text-xs text-white/40">
                    {stats.inProgress > 0 && <span className="text-brand-300">{stats.inProgress} in progress · </span>}
                    {stats.overdue > 0 && <span className="text-red-400">{stats.overdue} overdue · </span>}
                    {stats.dueToday > 0 && <span className="text-yellow-400">{stats.dueToday} due today</span>}
                    {stats.overdue === 0 && stats.dueToday === 0 && stats.inProgress === 0 && "All caught up!"}
                  </p>
                </div>
              </div>
              <div className="flex-1" />
              <div className="grid grid-cols-4 gap-4">
                {[
                  { label: "Total", value: stats.total, color: "#3d5aff" },
                  { label: "Done", value: stats.completed, color: "#06d6a0" },
                  { label: "Overdue", value: stats.overdue, color: "#ff4d6d" },
                  { label: "Today", value: stats.dueToday, color: "#ffd166" },
                ].map(({ label, value, color }) => (
                  <div key={label} className="text-center">
                    <p className="text-xl font-bold font-display" style={{ color }}>{value}</p>
                    <p className="text-[10px] text-white/30">{label}</p>
                  </div>
                ))}
              </div>
              <div className="min-w-[120px]">
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-white/40">Progress</span>
                  <span className="text-white font-bold">{completionRate}%</span>
                </div>
                <ProgressBar value={completionRate} color="#06d6a0" />
              </div>
            </div>
          </motion.div>

          {/* Grouped tasks */}
          {groups.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <div className="w-16 h-16 rounded-2xl bg-white/[0.04] border border-white/[0.06] flex items-center justify-center mb-4">
                <CheckSquare size={28} className="text-white/20" />
              </div>
              <h3 className="text-base font-semibold text-white/40 mb-1">No tasks found</h3>
              <p className="text-sm text-white/25">You have no tasks assigned yet.</p>
            </div>
          ) : (
            <div className="space-y-6">
              {groups.map((group) => (
                <div key={group.key}>
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: group.color }} />
                    <h3 className="font-display font-semibold text-white text-sm">{group.label}</h3>
                    <span className="px-2 py-0.5 rounded-lg text-xs font-bold"
                      style={{ background: `${group.color}20`, color: group.color }}>
                      {group.tasks.length}
                    </span>
                    <div className="flex-1 h-px bg-white/[0.05]" />
                  </div>

                  <motion.div variants={stagger} initial="hidden" animate="show" className="space-y-2">
                    {group.tasks.map((task) => {
                      const dueLabel = getDueLabel(task.dueDate, task.status);
                      const isCompleting = completingId === task._id;

                      return (
                        <motion.div key={task._id} variants={item}
                          className="flex items-center gap-3 p-3.5 rounded-xl bg-surface-50 border border-white/[0.07] hover:border-white/[0.14] transition-all group">
                          {/* Complete button */}
                          <button
                            onClick={() => quickComplete(task)}
                            disabled={task.status === "completed" || isCompleting}
                            className={`flex-shrink-0 transition-all ${task.status === "completed" ? "text-green-400" : "text-white/20 hover:text-green-400"}`}
                          >
                            {isCompleting ? (
                              <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 0.8, ease: "linear" }}
                                className="w-4 h-4 rounded-full border-2 border-brand-500/20 border-t-brand-500" />
                            ) : task.status === "completed" ? (
                              <CheckCircle2 size={18} />
                            ) : (
                              <Circle size={18} />
                            )}
                          </button>

                          {/* Priority dot */}
                          <div className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                            style={{ background: task.priority === "high" ? "#ff4d6d" : task.priority === "medium" ? "#ffd166" : "#06d6a0" }} />

                          {/* Main content */}
                          <div
                            className="flex-1 min-w-0 cursor-pointer"
                            onClick={() => { setEditTask(task); setModalOpen(true); }}
                          >
                            <p className={`text-sm font-medium truncate ${task.status === "completed" ? "line-through text-white/30" : "text-white group-hover:text-brand-300"} transition-colors`}>
                              {task.title}
                            </p>
                            <div className="flex items-center gap-2 mt-0.5 text-[11px] text-white/30">
                              {task.project && (
                                <>
                                  <div className="w-1.5 h-1.5 rounded-full" style={{ background: task.project.color || "#3d5aff" }} />
                                  <span>{task.project.name}</span>
                                </>
                              )}
                              {task.dueDate && (
                                <>
                                  <span className="opacity-40">·</span>
                                  <Calendar size={9} />
                                  <span>{formatDate(task.dueDate, "MMM d")}</span>
                                </>
                              )}
                              {task.estimatedTime > 0 && (
                                <>
                                  <span className="opacity-40">·</span>
                                  <Clock size={9} />
                                  <span>{minutesToHours(task.estimatedTime)}</span>
                                </>
                              )}
                            </div>
                          </div>

                          {/* Right side */}
                          <div className="flex items-center gap-2 flex-shrink-0">
                            {dueLabel && (
                              <span className={`px-2 py-0.5 rounded-lg text-[10px] font-medium ${dueLabel.bg}`}>
                                {dueLabel.label}
                              </span>
                            )}
                            {task.completionPercent > 0 && task.completionPercent < 100 && (
                              <span className="text-[11px] text-brand-400 font-medium">{task.completionPercent}%</span>
                            )}
                            <PriorityBadge priority={task.priority} />
                          </div>
                        </motion.div>
                      );
                    })}
                  </motion.div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <TaskModal isOpen={modalOpen} onClose={() => setModalOpen(false)} task={editTask} onSaved={fetchTasks} />
    </AppLayout>
  );
}
