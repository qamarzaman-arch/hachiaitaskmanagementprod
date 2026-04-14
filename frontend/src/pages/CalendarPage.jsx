import React, { useEffect, useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronLeft, ChevronRight, Calendar, Clock, Plus,
  Filter, ChevronDown, AlertTriangle,
} from "lucide-react";
import {
  format, startOfMonth, endOfMonth, startOfWeek, endOfWeek,
  eachDayOfInterval, isSameMonth, isSameDay, isToday,
  addMonths, subMonths, parseISO, isAfter, isBefore,
} from "date-fns";
import AppLayout from "../components/layout/AppLayout";
import TopBar from "../components/layout/TopBar";
import TaskModal from "../components/modals/TaskModal";
import { PriorityBadge, Avatar, LoadingScreen } from "../components/shared/UIComponents";
import { useAuth } from "../context/AuthContext";
import api from "../utils/api";
import { truncate, minutesToHours } from "../utils/helpers";

const PRIORITY_COLORS = { high: "#ff4d6d", medium: "#ffd166", low: "#06d6a0" };
const STATUS_COLORS = { pending: "#8b90a7", in_progress: "#3d5aff", completed: "#06d6a0" };

export default function CalendarPage() {
  const { isAdmin } = useAuth();
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editTask, setEditTask] = useState(null);
  const [projectFilter, setProjectFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [viewMode, setViewMode] = useState("month"); // month | week

  const fetchData = async () => {
    setLoading(true);
    try {
      const [tasksRes, projRes] = await Promise.all([
        api.get("/tasks?limit=200"),
        api.get("/projects"),
      ]);
      setTasks(tasksRes.data.tasks || []);
      setProjects(projRes.data.projects || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  const filteredTasks = useMemo(() => {
    let list = tasks;
    if (projectFilter) list = list.filter((t) => t.project?._id === projectFilter);
    if (priorityFilter) list = list.filter((t) => t.priority === priorityFilter);
    return list;
  }, [tasks, projectFilter, priorityFilter]);

  // Build calendar days
  const calendarDays = useMemo(() => {
    const monthStart = startOfMonth(currentMonth);
    const monthEnd = endOfMonth(currentMonth);
    const start = startOfWeek(monthStart, { weekStartsOn: 1 });
    const end = endOfWeek(monthEnd, { weekStartsOn: 1 });
    return eachDayOfInterval({ start, end });
  }, [currentMonth]);

  // Map tasks to dates (by dueDate)
  const tasksByDate = useMemo(() => {
    const map = {};
    filteredTasks.forEach((task) => {
      if (!task.dueDate) return;
      const key = format(parseISO(task.dueDate), "yyyy-MM-dd");
      if (!map[key]) map[key] = [];
      map[key].push(task);
    });
    return map;
  }, [filteredTasks]);

  const selectedDateTasks = useMemo(() => {
    if (!selectedDate) return [];
    const key = format(selectedDate, "yyyy-MM-dd");
    return tasksByDate[key] || [];
  }, [selectedDate, tasksByDate]);

  // Stats
  const monthTasks = useMemo(() => {
    const monthStart = startOfMonth(currentMonth);
    const monthEnd = endOfMonth(currentMonth);
    return filteredTasks.filter((t) => {
      if (!t.dueDate) return false;
      const d = parseISO(t.dueDate);
      return !isBefore(d, monthStart) && !isAfter(d, monthEnd);
    });
  }, [filteredTasks, currentMonth]);

  const overdueTasks = monthTasks.filter(
    (t) => t.status !== "completed" && t.dueDate && isBefore(parseISO(t.dueDate), new Date())
  );

  const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  if (loading) {
    return <AppLayout><TopBar title="Calendar" /><LoadingScreen /></AppLayout>;
  }

  return (
    <AppLayout>
      <TopBar
        title="Calendar"
        onNewClick={isAdmin ? () => { setEditTask(null); setModalOpen(true); } : null}
        newLabel="New Task"
      />
      <div className="flex-1 overflow-hidden flex flex-col">
        {/* Toolbar */}
        <div className="px-6 py-3 border-b border-white/[0.06] bg-surface/80 flex items-center gap-3 flex-wrap">
          {/* Month navigation */}
          <div className="flex items-center gap-2">
            <button onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
              className="p-2 rounded-lg hover:bg-white/[0.06] text-white/40 hover:text-white transition-colors">
              <ChevronLeft size={16} />
            </button>
            <h2 className="font-display font-bold text-white text-base min-w-[160px] text-center">
              {format(currentMonth, "MMMM yyyy")}
            </h2>
            <button onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
              className="p-2 rounded-lg hover:bg-white/[0.06] text-white/40 hover:text-white transition-colors">
              <ChevronRight size={16} />
            </button>
            <button onClick={() => { setCurrentMonth(new Date()); setSelectedDate(new Date()); }}
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-brand-500/15 text-brand-400 hover:bg-brand-500/25 transition-colors ml-1">
              Today
            </button>
          </div>

          <div className="flex-1" />

          {/* Filters */}
          <select className="input py-1.5 h-8 text-xs appearance-none max-w-[180px]"
            value={projectFilter} onChange={(e) => setProjectFilter(e.target.value)}>
            <option value="">All Projects</option>
            {projects.map((p) => <option key={p._id} value={p._id} className="bg-surface-50">{p.name}</option>)}
          </select>
          <select className="input py-1.5 h-8 text-xs appearance-none max-w-[140px]"
            value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)}>
            <option value="">All Priorities</option>
            <option value="high" className="bg-surface-50">High</option>
            <option value="medium" className="bg-surface-50">Medium</option>
            <option value="low" className="bg-surface-50">Low</option>
          </select>

          {/* Stats pills */}
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-lg bg-brand-500/15 text-brand-300 text-xs font-medium">
              {monthTasks.length} tasks
            </span>
            {overdueTasks.length > 0 && (
              <span className="px-2.5 py-1 rounded-lg bg-red-500/15 text-red-400 text-xs font-medium flex items-center gap-1">
                <AlertTriangle size={11} /> {overdueTasks.length} overdue
              </span>
            )}
          </div>
        </div>

        {/* Calendar + Day Panel */}
        <div className="flex-1 flex overflow-hidden">
          {/* Calendar Grid */}
          <div className="flex-1 overflow-y-auto p-4">
            {/* Weekday headers */}
            <div className="grid grid-cols-7 mb-1">
              {WEEKDAYS.map((day) => (
                <div key={day} className="text-center text-[11px] font-medium text-white/30 uppercase tracking-wider py-2">
                  {day}
                </div>
              ))}
            </div>

            {/* Days grid */}
            <div className="grid grid-cols-7 gap-1">
              {calendarDays.map((day) => {
                const key = format(day, "yyyy-MM-dd");
                const dayTasks = tasksByDate[key] || [];
                const inMonth = isSameMonth(day, currentMonth);
                const today = isToday(day);
                const selected = selectedDate && isSameDay(day, selectedDate);
                const hasOverdue = dayTasks.some(
                  (t) => t.status !== "completed" && isBefore(parseISO(t.dueDate), new Date())
                );

                return (
                  <motion.div
                    key={key}
                    whileHover={{ scale: 1.02 }}
                    onClick={() => setSelectedDate(day)}
                    className={`min-h-[100px] rounded-xl p-2 cursor-pointer transition-all border ${
                      selected
                        ? "border-brand-500/50 bg-brand-500/10"
                        : today
                        ? "border-brand-500/30 bg-brand-500/5"
                        : inMonth
                        ? "border-white/[0.05] bg-surface-50/50 hover:border-white/[0.12] hover:bg-surface-50"
                        : "border-transparent bg-transparent opacity-40"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className={`text-xs font-medium ${
                        today ? "text-brand-400 font-bold" : inMonth ? "text-white/60" : "text-white/20"
                      }`}>
                        {format(day, "d")}
                      </span>
                      {dayTasks.length > 0 && (
                        <span className="text-[10px] font-bold text-white/30">{dayTasks.length}</span>
                      )}
                    </div>

                    {/* Task dots / previews */}
                    <div className="space-y-0.5">
                      {dayTasks.slice(0, 3).map((task) => (
                        <div
                          key={task._id}
                          className="flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] truncate"
                          style={{
                            background: `${task.project?.color || PRIORITY_COLORS[task.priority]}15`,
                            borderLeft: `2px solid ${task.project?.color || PRIORITY_COLORS[task.priority]}`,
                          }}
                          onClick={(e) => { e.stopPropagation(); setEditTask(task); setModalOpen(true); }}
                        >
                          <span className={`truncate ${task.status === "completed" ? "line-through text-white/30" : "text-white/70"}`}>
                            {truncate(task.title, 20)}
                          </span>
                        </div>
                      ))}
                      {dayTasks.length > 3 && (
                        <p className="text-[10px] text-white/30 pl-1.5">+{dayTasks.length - 3} more</p>
                      )}
                    </div>

                    {hasOverdue && (
                      <div className="mt-auto pt-1">
                        <div className="w-full h-0.5 rounded-full bg-red-500/40" />
                      </div>
                    )}
                  </motion.div>
                );
              })}
            </div>
          </div>

          {/* Day Detail Panel */}
          <AnimatePresence>
            {selectedDate && (
              <motion.div
                initial={{ width: 0, opacity: 0 }}
                animate={{ width: 340, opacity: 1 }}
                exit={{ width: 0, opacity: 0 }}
                transition={{ type: "spring", damping: 25, stiffness: 250 }}
                className="border-l border-white/[0.07] bg-surface-50/50 flex-shrink-0 overflow-hidden"
              >
                <div className="w-[340px] h-full flex flex-col">
                  <div className="px-5 py-4 border-b border-white/[0.07] flex items-center justify-between flex-shrink-0">
                    <div>
                      <h3 className="font-display font-bold text-white text-sm">
                        {format(selectedDate, "EEEE")}
                      </h3>
                      <p className="text-xs text-white/40">{format(selectedDate, "MMMM d, yyyy")}</p>
                    </div>
                    <span className="px-2 py-0.5 rounded-lg bg-white/[0.06] text-xs font-bold text-white/50">
                      {selectedDateTasks.length}
                    </span>
                  </div>

                  <div className="flex-1 overflow-y-auto p-4 space-y-2">
                    {selectedDateTasks.length === 0 ? (
                      <div className="text-center py-12">
                        <Calendar size={32} className="text-white/10 mx-auto mb-3" />
                        <p className="text-sm text-white/30">No tasks due this day</p>
                        {isAdmin && (
                          <button
                            onClick={() => { setEditTask(null); setModalOpen(true); }}
                            className="mt-3 px-3 py-1.5 rounded-lg bg-brand-500/15 text-brand-400 text-xs font-medium hover:bg-brand-500/25 transition-colors"
                          >
                            <Plus size={12} className="inline mr-1" />Add Task
                          </button>
                        )}
                      </div>
                    ) : (
                      selectedDateTasks.map((task) => (
                        <motion.div
                          key={task._id}
                          initial={{ opacity: 0, x: 8 }}
                          animate={{ opacity: 1, x: 0 }}
                          className="p-3 rounded-xl bg-surface-50 border border-white/[0.07] hover:border-white/[0.14] cursor-pointer transition-all group"
                          onClick={() => { setEditTask(task); setModalOpen(true); }}
                        >
                          <div className="flex items-start gap-2 mb-2">
                            <div
                              className="w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0"
                              style={{ background: PRIORITY_COLORS[task.priority] }}
                            />
                            <p className={`text-sm font-medium flex-1 leading-snug ${
                              task.status === "completed" ? "line-through text-white/30" : "text-white group-hover:text-brand-300"
                            } transition-colors`}>
                              {task.title}
                            </p>
                          </div>

                          {task.project && (
                            <div className="flex items-center gap-1.5 mb-2 ml-3.5">
                              <div className="w-2 h-2 rounded-full" style={{ background: task.project.color || "#3d5aff" }} />
                              <span className="text-[11px] text-white/40">{task.project.name}</span>
                            </div>
                          )}

                          <div className="flex items-center justify-between ml-3.5">
                            <PriorityBadge priority={task.priority} />
                            <div className="flex items-center gap-2">
                              <span
                                className="px-2 py-0.5 rounded-lg text-[10px] font-medium"
                                style={{
                                  background: `${STATUS_COLORS[task.status]}20`,
                                  color: STATUS_COLORS[task.status],
                                }}
                              >
                                {task.status === "in_progress" ? "In Progress" : task.status?.charAt(0).toUpperCase() + task.status?.slice(1)}
                              </span>
                              {task.assignedTo && <Avatar name={task.assignedTo.name} size="sm" />}
                            </div>
                          </div>

                          {task.estimatedTime > 0 && (
                            <div className="mt-2 pt-2 border-t border-white/[0.05] flex items-center gap-1 text-[11px] text-white/25 ml-3.5">
                              <Clock size={10} /> {minutesToHours(task.estimatedTime)} est.
                              {task.actualTime > 0 && (
                                <> · <span className="text-brand-400">{minutesToHours(task.actualTime)} actual</span></>
                              )}
                            </div>
                          )}
                        </motion.div>
                      ))
                    )}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <TaskModal isOpen={modalOpen} onClose={() => setModalOpen(false)} task={editTask} onSaved={fetchData} />
    </AppLayout>
  );
}
