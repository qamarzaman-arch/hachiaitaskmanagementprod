import React, { useState, useEffect, useRef } from "react";
import { Calendar, CheckSquare, Clock, Pencil, Settings, Eye, EyeOff } from "lucide-react";
import { Avatar, EmptyState, PriorityBadge, StatusBadge } from "../shared/UIComponents";
import { formatDate, minutesToHours } from "../../utils/helpers";

const formatStatusLabel = (status) => {
  const labels = {
    pending: "To Do",
    in_progress: "In Progress",
    completed: "Done",
  };

  return labels[status] || status;
};

export default function ProjectTaskList({ tasks, canEdit, onEditTask }) {
  const [columnVisibility, setColumnVisibility] = useState({
    task: true,
    description: true,
    phase: true,
    activity: true,
    status: true,
    priority: true,
    assignee: true,
    dueDate: true,
    time: true,
    latestComment: true,
    action: true,
  });

  const [showColumnSelector, setShowColumnSelector] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setShowColumnSelector(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const toggleColumn = (column) => {
    setColumnVisibility(prev => ({
      ...prev,
      [column]: !prev[column]
    }));
  };

  const columnDefinitions = [
    { key: 'task', label: 'Task', required: true },
    { key: 'description', label: 'Description', required: false },
    { key: 'phase', label: 'Phase', required: false },
    { key: 'activity', label: 'Activity', required: false },
    { key: 'status', label: 'Status', required: false },
    { key: 'priority', label: 'Priority', required: false },
    { key: 'assignee', label: 'Assignee', required: false },
    { key: 'dueDate', label: 'Due Date', required: false },
    { key: 'time', label: 'Time', required: false },
    { key: 'spillOver', label: 'Spill Over', required: false },
    { key: 'latestComment', label: 'Latest Comment', required: false },
    { key: 'action', label: 'Action', required: false },
  ];
  return (
    <section className="rounded-3xl border border-white/[0.08] bg-white/[0.03] overflow-hidden">
      <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.06]">
        <div>
          <h3 className="text-lg font-display font-bold text-white">Project Tasks</h3>
          <p className="text-sm text-white/35 mt-1">All work created in this project appears here only. {canEdit && "Double-click rows or click task names to edit."}</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative">
            <button
              onClick={() => setShowColumnSelector(!showColumnSelector)}
              className="inline-flex items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2 text-sm text-white/70 hover:bg-white/[0.08] hover:text-white transition-colors"
            >
              <Settings size={13} />
              Columns
            </button>
            {showColumnSelector && (
              <div ref={dropdownRef} className="absolute right-0 top-full mt-2 w-56 rounded-xl border border-white/[0.08] bg-surface/95 backdrop-blur-sm p-3 shadow-xl z-10 max-h-64 overflow-y-auto">
                <div className="text-xs uppercase tracking-[0.16em] text-white/40 mb-3">Show Columns</div>
                <div className="space-y-2">
                  {columnDefinitions.map((col) => (
                    <label key={col.key} className="flex items-center gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={columnVisibility[col.key]}
                        onChange={() => !col.required && toggleColumn(col.key)}
                        disabled={col.required}
                        className="rounded border-white/[0.08] bg-white/[0.05] text-brand-500 focus:ring-brand-500/50"
                      />
                      <span className={`text-sm ${col.required ? 'text-white/50' : 'text-white/70'}`}>
                        {col.label}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            )}
          </div>
          <div className="text-sm text-white/40">{tasks.length} task{tasks.length === 1 ? "" : "s"}</div>
        </div>
      </div>

      {tasks.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title="No tasks in this project"
          description="Create the first task and it will appear here immediately."
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1200px]">
            <thead className="bg-white/[0.02] text-left">
              <tr className="text-[11px] uppercase tracking-[0.16em] text-white/28">
                {columnVisibility.task && <th className="px-5 py-3 font-medium">Task</th>}
                {columnVisibility.description && <th className="px-5 py-3 font-medium">Description</th>}
                {columnVisibility.phase && <th className="px-5 py-3 font-medium">Phase</th>}
                {columnVisibility.activity && <th className="px-5 py-3 font-medium">Activity</th>}
                {columnVisibility.status && <th className="px-5 py-3 font-medium">Status</th>}
                {columnVisibility.priority && <th className="px-5 py-3 font-medium">Priority</th>}
                {columnVisibility.assignee && <th className="px-5 py-3 font-medium">Assignee</th>}
                {columnVisibility.dueDate && <th className="px-5 py-3 font-medium">Due Date</th>}
                {columnVisibility.time && <th className="px-5 py-3 font-medium">Time</th>}
                {columnVisibility.spillOver && <th className="px-5 py-3 font-medium">Spill Over</th>}
                {columnVisibility.latestComment && <th className="px-5 py-3 font-medium">Latest Comment</th>}
                {columnVisibility.action && <th className="px-5 py-3 font-medium">Action</th>}
              </tr>
            </thead>
            <tbody>
              {tasks.map((task) => (
                <tr 
                  key={task._id} 
                  className="border-t border-white/[0.05] align-top hover:bg-white/[0.02] transition-colors cursor-pointer"
                  onDoubleClick={() => canEdit && onEditTask?.(task)}
                >
                  {columnVisibility.task && (
                    <td className="px-5 py-4">
                      <p 
                        className="text-sm font-medium text-white hover:text-brand-400 cursor-pointer transition-colors" 
                        onClick={() => canEdit && onEditTask?.(task)}
                        title={canEdit ? "Click to edit task" : ""}
                      >
                        {task.title}
                      </p>
                    </td>
                  )}
                  {columnVisibility.description && (
                    <td className="px-5 py-4">
                      <div className="text-sm text-white/70 max-w-xs break-words">
                        {task.description || "No description added yet."}
                      </div>
                    </td>
                  )}
                  {columnVisibility.phase && (
                    <td className="px-5 py-4">
                      <div className="text-sm text-white">{task.projectPhase || "Unassigned"}</div>
                      {task.process && <p className="text-[11px] text-white/40 mt-1">{task.process?.name || task.process}</p>}
                    </td>
                  )}
                  {columnVisibility.activity && (
                    <td className="px-5 py-4">
                      <div className="text-sm text-white">{task.activityType || "Unassigned"}</div>
                      {task.taskType && <p className="text-[11px] text-white/40 mt-1">{task.taskType.replace(/_/g, " ")}</p>}
                    </td>
                  )}
                  {columnVisibility.status && (
                    <td className="px-5 py-4">
                      <StatusBadge status={task.status} />
                      <p className="text-[11px] text-white/28 mt-2">{formatStatusLabel(task.status)}</p>
                    </td>
                  )}
                  {columnVisibility.priority && (
                    <td className="px-5 py-4">
                      <PriorityBadge priority={task.priority} />
                    </td>
                  )}
                  {columnVisibility.assignee && (
                    <td className="px-5 py-4">
                      {task.assignedTo ? (
                        <div className="flex items-center gap-2">
                          <Avatar name={task.assignedTo.name} size="sm" />
                          <div>
                            <p className="text-sm text-white">{task.assignedTo.name}</p>
                            <p className="text-[11px] text-white/30">{task.assignedTo.email}</p>
                          </div>
                        </div>
                      ) : (
                        <span className="text-sm text-white/30">Unassigned</span>
                      )}
                    </td>
                  )}
                  {columnVisibility.dueDate && (
                    <td className="px-5 py-4">
                      {task.dueDate ? (
                        <div className="inline-flex items-center gap-2 text-sm text-white/70">
                          <Calendar size={13} />
                          {formatDate(task.dueDate)}
                        </div>
                      ) : (
                        <span className="text-sm text-white/30">No due date</span>
                      )}
                    </td>
                  )}
                  {columnVisibility.time && (
                    <td className="px-5 py-4">
                      <div className="space-y-1 text-sm text-white/70">
                        <div className="inline-flex items-center gap-2">
                          <Clock size={13} />
                          {minutesToHours(task.actualTime || 0)} tracked
                        </div>
                        <p className="text-[11px] text-white/30">
                          {task.estimatedTime ? `${minutesToHours(task.estimatedTime)} estimated` : "No estimate"}
                        </p>
                      </div>
                    </td>
                  )}
                  {columnVisibility.spillOver && (
                    <td className="px-5 py-4">
                      <div className="text-sm text-white/70">
                        {task.actualDueDate && task.dueDate ? (
                          (() => {
                            const diff = Math.ceil((new Date(task.actualDueDate) - new Date(task.dueDate)) / (1000 * 60 * 60 * 24));
                            return diff > 0 ? `${diff} days` : diff < 0 ? `${Math.abs(diff)} days early` : 'On time';
                          })()
                        ) : (
                          <span className="text-white/30">N/A</span>
                        )}
                      </div>
                    </td>
                  )}
                  {columnVisibility.latestComment && (
                    <td className="px-5 py-4">
                      <div className="text-sm text-white/70 max-w-xs break-words">
                        {task.latestComment || "No comments yet."}
                      </div>
                    </td>
                  )}
                  {columnVisibility.action && (
                    <td className="px-5 py-4">
                      {canEdit ? (
                        <button
                          onClick={() => onEditTask?.(task)}
                          className="inline-flex items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2 text-sm text-white/70 hover:bg-white/[0.08] hover:text-white transition-colors"
                        >
                          <Pencil size={13} />
                          Edit
                        </button>
                      ) : (
                        <span className="text-sm text-white/25">View only</span>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
