import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut } from "lucide-react";
import {
  addDays,
  addMonths,
  addWeeks,
  differenceInDays,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isBefore,
  isToday,
  parseISO,
  startOfDay,
  startOfMonth,
  startOfWeek,
  subMonths,
  subWeeks,
} from "date-fns";
import AppLayout from "../components/layout/AppLayout";
import TopBar from "../components/layout/TopBar";
import TaskModal from "../components/modals/TaskModal";
import { Avatar, LoadingScreen } from "../components/shared/UIComponents";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import api, { bustCache } from "../utils/api";
import { truncate } from "../utils/helpers";

const PRIORITY_COLORS = { high: "#ff4d6d", medium: "#ffd166", low: "#06d6a0" };
const STATUS_COLORS = { pending: "#8b90a7", in_progress: "#3d5aff", completed: "#06d6a0" };

const toDateOnly = (date) => format(date, "yyyy-MM-dd");

export default function TimelinePage() {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [viewMode, setViewMode] = useState("month");
  const [currentWeek, setCurrentWeek] = useState(new Date());
  const [projectFilter, setProjectFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [groupBy, setGroupBy] = useState("project");
  const [modalOpen, setModalOpen] = useState(false);
  const [editTask, setEditTask] = useState(null);
  const [cellWidth, setCellWidth] = useState(36);
  const [dragState, setDragState] = useState(null);
  const scrollRef = useRef(null);
  const suppressClickRef = useRef(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [tasksRes, projRes] = await Promise.all([
        api.get("/tasks?limit=200", { noCache: true }),
        api.get("/projects", { noCache: true }),
      ]);
      setTasks(tasksRes.data.tasks || []);
      setProjects(projRes.data.projects || []);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const timelineStart = viewMode === "week"
    ? startOfWeek(subWeeks(currentWeek, 1), { weekStartsOn: 1 })
    : startOfMonth(subMonths(currentMonth, 1));
  const timelineEnd = viewMode === "week"
    ? endOfWeek(addWeeks(currentWeek, 1), { weekStartsOn: 1 })
    : endOfMonth(addMonths(currentMonth, 1));

  const days = useMemo(
    () => eachDayOfInterval({ start: timelineStart, end: timelineEnd }),
    [timelineStart.getTime(), timelineEnd.getTime()]
  );

  const filteredTasks = useMemo(() => {
    let list = tasks.filter((task) => task.dueDate || task.startDate);
    if (projectFilter) list = list.filter((task) => task.project?._id === projectFilter);
    if (statusFilter) list = list.filter((task) => task.status === statusFilter);
    return list;
  }, [projectFilter, statusFilter, tasks]);

  const groups = useMemo(() => {
    const map = {};
    filteredTasks.forEach((task) => {
      let key;
      let label;
      let color;

      if (groupBy === "project") {
        key = task.project?._id || "none";
        label = task.project?.name || "No Project";
        color = task.project?.color || "#8b90a7";
      } else if (groupBy === "assignee") {
        key = task.assignedTo?._id || "unassigned";
        label = task.assignedTo?.name || "Unassigned";
        color = "#3d5aff";
      } else {
        key = task.priority || "none";
        label = task.priority ? `${task.priority.charAt(0).toUpperCase()}${task.priority.slice(1)}` : "No Priority";
        color = PRIORITY_COLORS[task.priority] || "#8b90a7";
      }

      if (!map[key]) map[key] = { key, label, color, tasks: [] };
      map[key].tasks.push(task);
    });
    return Object.values(map);
  }, [filteredTasks, groupBy]);

  useEffect(() => {
    if (!loading && scrollRef.current) {
      const todayIdx = days.findIndex((day) => isToday(day));
      if (todayIdx >= 0) {
        scrollRef.current.scrollLeft = Math.max(0, todayIdx * cellWidth - 300);
      }
    }
  }, [cellWidth, days, loading, viewMode]);

  const getBarStyle = (task) => {
    const start = task.startDate ? parseISO(task.startDate) : task.dueDate ? parseISO(task.dueDate) : null;
    const end = task.dueDate ? parseISO(task.dueDate) : start;
    if (!start) return null;

    const startIdx = differenceInDays(start, timelineStart);
    const duration = Math.max(1, differenceInDays(end, start) + 1);
    const left = Math.max(0, startIdx * cellWidth);
    const width = duration * cellWidth;
    const isOverdue = task.status !== "completed" && end && isBefore(end, startOfDay(new Date()));

    return { left, width, isOverdue };
  };

  const months = useMemo(() => {
    const result = [];
    let current = null;

    days.forEach((day, index) => {
      const monthLabel = format(day, "MMM yyyy");
      if (monthLabel !== current) {
        if (result.length > 0) {
          result[result.length - 1].span = index - result[result.length - 1].start;
        }
        result.push({ label: monthLabel, start: index, span: 0 });
        current = monthLabel;
      }
    });

    if (result.length > 0) {
      result[result.length - 1].span = days.length - result[result.length - 1].start;
    }

    return result;
  }, [days]);

  const applyTaskDatePreview = (taskId, startDate, dueDate) => {
    setTasks((current) =>
      current.map((task) =>
        task._id === taskId
          ? {
              ...task,
              startDate: startDate ? startDate.toISOString() : null,
              dueDate: dueDate ? dueDate.toISOString() : null,
            }
          : task
      )
    );
  };

  const beginDrag = (event, task, mode) => {
    if (!isAdmin) return;

    event.preventDefault();
    event.stopPropagation();

    const hasExplicitStartDate = Boolean(task.startDate);
    const originalStartDate = task.startDate ? parseISO(task.startDate) : task.dueDate ? parseISO(task.dueDate) : new Date();
    const originalDueDate = task.dueDate ? parseISO(task.dueDate) : originalStartDate;

    setDragState({
      taskId: task._id,
      mode,
      startX: event.clientX,
      hasExplicitStartDate,
      originalStartDate,
      originalDueDate,
      deltaDays: 0,
    });
  };

  useEffect(() => {
    if (!dragState) return undefined;

    const handleMouseMove = (event) => {
      const rawDeltaDays = Math.round((event.clientX - dragState.startX) / cellWidth);
      const minimumResizeDelta = differenceInDays(dragState.originalStartDate, dragState.originalDueDate);
      const deltaDays = dragState.mode === "resize-end"
        ? Math.max(rawDeltaDays, minimumResizeDelta)
        : rawDeltaDays;

      const nextStartDate = dragState.mode === "move" && dragState.hasExplicitStartDate
        ? addDays(dragState.originalStartDate, deltaDays)
        : dragState.hasExplicitStartDate
          ? dragState.originalStartDate
          : null;
      const nextDueDate = addDays(dragState.originalDueDate, deltaDays);

      applyTaskDatePreview(dragState.taskId, nextStartDate, nextDueDate);
      setDragState((current) => (current ? { ...current, deltaDays } : current));
    };

    const handleMouseUp = async () => {
      const activeDrag = dragState;
      setDragState(null);

      if (!activeDrag) return;
      if (!activeDrag.deltaDays) {
        applyTaskDatePreview(
          activeDrag.taskId,
          activeDrag.hasExplicitStartDate ? activeDrag.originalStartDate : null,
          activeDrag.originalDueDate
        );
        return;
      }

      suppressClickRef.current = true;
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 150);

      const nextStartDate = activeDrag.mode === "move" && activeDrag.hasExplicitStartDate
        ? addDays(activeDrag.originalStartDate, activeDrag.deltaDays)
        : activeDrag.hasExplicitStartDate
          ? activeDrag.originalStartDate
          : null;
      const nextDueDate = addDays(activeDrag.originalDueDate, activeDrag.deltaDays);

      try {
        const payload = {
          dueDate: toDateOnly(nextDueDate),
          ...(activeDrag.mode === "move" && activeDrag.hasExplicitStartDate && {
            startDate: toDateOnly(nextStartDate),
          }),
        };

        await api.put(`/tasks/${activeDrag.taskId}`, payload);
        bustCache("/tasks", "/dashboard");
      } catch (error) {
        console.error("Failed to update task timeline:", error);
        applyTaskDatePreview(
          activeDrag.taskId,
          activeDrag.hasExplicitStartDate ? activeDrag.originalStartDate : null,
          activeDrag.originalDueDate
        );
        toast("Failed to update task dates", "error");
      }
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [cellWidth, dragState, toast]);

  if (loading) {
    return <AppLayout><TopBar title="Timeline" /><LoadingScreen /></AppLayout>;
  }

  return (
    <AppLayout>
      <TopBar
        title="Timeline"
        onNewClick={isAdmin ? () => { setEditTask(null); setModalOpen(true); } : null}
        newLabel="New Task"
      />
      <div className="flex-1 overflow-hidden flex flex-col">
        <div className="px-6 py-3 border-b border-white/[0.06] bg-surface/80 flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-1 bg-white/[0.03] border border-white/[0.06] rounded-lg p-0.5">
            <button
              onClick={() => setViewMode("month")}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${viewMode === "month" ? "bg-white/[0.1] text-white" : "text-white/40 hover:text-white"}`}
            >
              Month
            </button>
            <button
              onClick={() => setViewMode("week")}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${viewMode === "week" ? "bg-white/[0.1] text-white" : "text-white/40 hover:text-white"}`}
            >
              Week
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => viewMode === "week" ? setCurrentWeek(subWeeks(currentWeek, 1)) : setCurrentMonth(subMonths(currentMonth, 1))}
              className="p-2 rounded-lg hover:bg-white/[0.06] text-white/40 hover:text-white transition-colors"
            >
              <ChevronLeft size={16} />
            </button>
            <h2 className="font-display font-semibold text-white text-sm min-w-[160px] text-center">
              {viewMode === "week"
                ? `${format(startOfWeek(currentWeek, { weekStartsOn: 1 }), "MMM d")} - ${format(endOfWeek(currentWeek, { weekStartsOn: 1 }), "MMM d, yyyy")}`
                : format(currentMonth, "MMMM yyyy")}
            </h2>
            <button
              onClick={() => viewMode === "week" ? setCurrentWeek(addWeeks(currentWeek, 1)) : setCurrentMonth(addMonths(currentMonth, 1))}
              className="p-2 rounded-lg hover:bg-white/[0.06] text-white/40 hover:text-white transition-colors"
            >
              <ChevronRight size={16} />
            </button>
            <button
              onClick={() => { setCurrentMonth(new Date()); setCurrentWeek(new Date()); }}
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-brand-500/15 text-brand-400 hover:bg-brand-500/25 transition-colors"
            >
              Today
            </button>
          </div>

          <div className="flex-1" />

          <div className="flex items-center gap-1 bg-white/[0.03] border border-white/[0.06] rounded-lg p-0.5">
            {[
              { id: "project", label: "Project" },
              { id: "assignee", label: "Assignee" },
              { id: "priority", label: "Priority" },
            ].map((group) => (
              <button
                key={group.id}
                onClick={() => setGroupBy(group.id)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                  groupBy === group.id ? "bg-white/[0.1] text-white" : "text-white/40 hover:text-white"
                }`}
              >
                {group.label}
              </button>
            ))}
          </div>

          <select
            className="input py-1.5 h-8 text-xs appearance-none max-w-[160px]"
            value={projectFilter}
            onChange={(event) => setProjectFilter(event.target.value)}
          >
            <option value="">All Projects</option>
            {projects.map((project) => (
              <option key={project._id} value={project._id} className="bg-surface-50">{project.name}</option>
            ))}
          </select>

          <select
            className="input py-1.5 h-8 text-xs appearance-none max-w-[130px]"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option value="">All Status</option>
            <option value="pending" className="bg-surface-50">Pending</option>
            <option value="in_progress" className="bg-surface-50">In Progress</option>
            <option value="completed" className="bg-surface-50">Completed</option>
          </select>

          <div className="flex items-center gap-1">
            <button
              onClick={() => setCellWidth(Math.max(20, cellWidth - 4))}
              className="p-1.5 rounded-lg hover:bg-white/[0.06] text-white/40 hover:text-white transition-colors"
            >
              <ZoomOut size={14} />
            </button>
            <button
              onClick={() => setCellWidth(Math.min(60, cellWidth + 4))}
              className="p-1.5 rounded-lg hover:bg-white/[0.06] text-white/40 hover:text-white transition-colors"
            >
              <ZoomIn size={14} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-hidden flex">
          <div className="w-[220px] flex-shrink-0 border-r border-white/[0.07] overflow-y-auto bg-surface-50/30">
            <div className="h-[60px] border-b border-white/[0.07] px-4 flex items-end pb-2">
              <span className="text-[11px] font-medium text-white/30 uppercase tracking-wider">
                {groupBy === "project" ? "Project" : groupBy === "assignee" ? "Assignee" : "Priority"}
              </span>
            </div>

            {groups.map((group) => (
              <div key={group.key}>
                <div className="px-4 py-2.5 border-b border-white/[0.05] flex items-center gap-2 bg-white/[0.02]">
                  <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: group.color }} />
                  <span className="text-xs font-semibold text-white truncate">{group.label}</span>
                  <span className="text-[10px] text-white/30 ml-auto">{group.tasks.length}</span>
                </div>

                {group.tasks.map((task) => (
                  <div
                    key={task._id}
                    className="px-4 py-2 border-b border-white/[0.03] flex items-center gap-2 hover:bg-white/[0.03] cursor-pointer transition-colors"
                    onClick={() => {
                      if (suppressClickRef.current) return;
                      setEditTask(task);
                      setModalOpen(true);
                    }}
                  >
                    <div className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: PRIORITY_COLORS[task.priority] }} />
                    <span className={`text-xs truncate flex-1 ${task.status === "completed" ? "line-through text-white/30" : "text-white/70"}`}>
                      {truncate(task.title, 24)}
                    </span>
                    {task.assignedTo && <Avatar name={task.assignedTo.name} size="sm" />}
                  </div>
                ))}
              </div>
            ))}

            {groups.length === 0 && (
              <div className="py-16 text-center text-sm text-white/20">No tasks with dates</div>
            )}
          </div>

          <div className="flex-1 overflow-auto" ref={scrollRef}>
            <div style={{ width: days.length * cellWidth, minHeight: "100%" }}>
              <div className="sticky top-0 z-10 bg-surface border-b border-white/[0.07]">
                <div className="flex h-[30px]">
                  {months.map((month) => (
                    <div
                      key={month.label}
                      style={{ width: month.span * cellWidth }}
                      className="flex items-center justify-center text-[11px] font-semibold text-white/50 border-r border-white/[0.05]"
                    >
                      {month.label}
                    </div>
                  ))}
                </div>

                <div className="flex h-[30px]">
                  {days.map((day) => {
                    const today = isToday(day);
                    const isWeekend = day.getDay() === 0 || day.getDay() === 6;
                    return (
                      <div
                        key={day.toISOString()}
                        style={{ width: cellWidth }}
                        className={`flex items-center justify-center text-[10px] border-r border-white/[0.03] ${
                          today ? "text-brand-400 font-bold bg-brand-500/10" : isWeekend ? "text-white/20 bg-white/[0.01]" : "text-white/30"
                        }`}
                      >
                        {cellWidth >= 28 ? format(day, "d") : (Number(format(day, "d")) % 2 === 1 ? format(day, "d") : "")}
                      </div>
                    );
                  })}
                </div>
              </div>

              {groups.map((group) => (
                <div key={group.key}>
                  <div className="h-[33px] bg-white/[0.02] border-b border-white/[0.05] relative">
                    {days.map((day) => isToday(day) ? (
                      <div
                        key={`today-group-${group.key}`}
                        className="absolute top-0 bottom-0 w-px bg-brand-500/30 z-[5]"
                        style={{ left: differenceInDays(day, timelineStart) * cellWidth + cellWidth / 2 }}
                      />
                    ) : null)}
                  </div>

                  {group.tasks.map((task) => {
                    const bar = getBarStyle(task);

                    return (
                      <div key={task._id} className="h-[33px] relative border-b border-white/[0.03]">
                        {days.map((day) => isToday(day) ? (
                          <div
                            key={day.toISOString()}
                            className="absolute top-0 bottom-0 w-px bg-brand-500/20"
                            style={{ left: differenceInDays(day, timelineStart) * cellWidth + cellWidth / 2 }}
                          />
                        ) : null)}

                        {bar && (
                          <motion.div
                            initial={{ scaleX: 0, opacity: 0 }}
                            animate={{ scaleX: 1, opacity: 1 }}
                            transition={{ duration: 0.4, ease: "easeOut" }}
                            className={`absolute top-1.5 h-[18px] rounded-md transition-all group ${
                              isAdmin ? "cursor-grab active:cursor-grabbing" : "cursor-pointer"
                            } ${dragState?.taskId === task._id ? "brightness-125" : "hover:brightness-125"}`}
                            style={{
                              left: bar.left,
                              width: Math.max(cellWidth, bar.width),
                              background: bar.isOverdue
                                ? "linear-gradient(90deg, #ff4d6d80, #ff4d6d50)"
                                : `linear-gradient(90deg, ${STATUS_COLORS[task.status]}90, ${STATUS_COLORS[task.status]}50)`,
                              border: `1px solid ${bar.isOverdue ? "#ff4d6d40" : STATUS_COLORS[task.status] + "40"}`,
                              transformOrigin: "left",
                            }}
                            onMouseDown={(event) => beginDrag(event, task, "move")}
                            onClick={() => {
                              if (suppressClickRef.current) return;
                              setEditTask(task);
                              setModalOpen(true);
                            }}
                          >
                            {bar.width > 60 && (
                              <span className="absolute inset-0 flex items-center px-2 text-[10px] font-medium text-white truncate pointer-events-none">
                                {truncate(task.title, Math.floor(bar.width / 6))}
                              </span>
                            )}

                            {task.completionPercent > 0 && (
                              <div
                                className="absolute top-0 left-0 bottom-0 rounded-l-md opacity-30 pointer-events-none"
                                style={{
                                  width: `${task.completionPercent}%`,
                                  background: STATUS_COLORS[task.status],
                                }}
                              />
                            )}

                            {isAdmin && (
                              <button
                                type="button"
                                aria-label={`Resize ${task.title}`}
                                className="absolute right-0 top-0 h-full w-2 cursor-ew-resize rounded-r-md border-l border-white/20 bg-white/10 opacity-0 transition-opacity group-hover:opacity-100"
                                onMouseDown={(event) => beginDrag(event, task, "resize-end")}
                              />
                            )}
                          </motion.div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <TaskModal isOpen={modalOpen} onClose={() => setModalOpen(false)} task={editTask} onSaved={fetchData} />
    </AppLayout>
  );
}
