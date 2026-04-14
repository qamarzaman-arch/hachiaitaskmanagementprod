import React from "react";
import { Link } from "react-router-dom";
import { FolderOpen, Layers3, Users, CheckSquare, ChevronRight } from "lucide-react";
import { Avatar, ProgressBar, StatusBadge } from "../shared/UIComponents";

export default function ProjectWorkspaceSidebar({
  projects,
  currentProjectId,
  currentProject,
  processes = [],
  selectedProcess,
  onProcessSelect,
  taskCount,
}) {
  return (
    <aside className="w-full xl:w-80 xl:min-w-80 border-r border-white/[0.06] bg-white/[0.02]">
      <div className="p-5 border-b border-white/[0.06]">
        <p className="text-[11px] uppercase tracking-[0.22em] text-white/25 mb-2">Projects</p>
        <h2 className="text-xl font-display font-bold text-white">Workspace</h2>
        <p className="text-sm text-white/35 mt-1">
          Open a project to manage its own tasks, people, and delivery flow.
        </p>
      </div>

      {currentProject && (
        <div className="p-5 border-b border-white/[0.06] space-y-4">
          <div className="flex items-start gap-3">
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center border"
              style={{ background: `${currentProject.color}18`, borderColor: `${currentProject.color}33` }}
            >
              <FolderOpen size={18} style={{ color: currentProject.color }} />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white truncate">{currentProject.name}</p>
              <p className="text-xs text-white/35 truncate">{currentProject.clientName}</p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-2xl border border-white/[0.06] bg-white/[0.03] p-3">
              <p className="text-[11px] text-white/30">Tasks</p>
              <p className="text-lg font-display font-bold text-white mt-1">{taskCount}</p>
            </div>
            <div className="rounded-2xl border border-white/[0.06] bg-white/[0.03] p-3">
              <p className="text-[11px] text-white/30">Team</p>
              <p className="text-lg font-display font-bold text-white mt-1">{currentProject.assignedPEs?.length || 0}</p>
            </div>
            <div className="rounded-2xl border border-white/[0.06] bg-white/[0.03] p-3">
              <p className="text-[11px] text-white/30">Done</p>
              <p className="text-lg font-display font-bold text-white mt-1">{currentProject.completionPercentage}%</p>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="text-white/35">Vendor progress</span>
              <span className="text-white font-medium">{currentProject.completedScope}/{currentProject.totalScope}</span>
            </div>
            <ProgressBar value={currentProject.completionPercentage} color={currentProject.color} />
          </div>

          <div className="flex items-center justify-between">
            <StatusBadge status={currentProject.status} />
            <div className="flex -space-x-2">
              {currentProject.assignedPEs?.slice(0, 4).map((pe) => (
                <Avatar key={pe._id} name={pe.name} size="sm" className="border-2 border-surface" />
              ))}
            </div>
          </div>
        </div>
      )}



      <div className="p-4 space-y-2 max-h-[calc(100vh-19rem)] overflow-y-auto">
        {projects.filter(p => p._id === currentProjectId).map((project) => {
          const active = project._id === currentProjectId;
          return (
            <Link
              key={project._id}
              to={`/projects/${project._id}`}
              className={`block rounded-2xl border px-4 py-3 transition-all ${
                active
                  ? "bg-white/[0.09] border-white/[0.12]"
                  : "bg-white/[0.02] border-white/[0.05] hover:bg-white/[0.05]"
              }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center border flex-shrink-0"
                  style={{ background: `${project.color}18`, borderColor: `${project.color}33` }}
                >
                  <FolderOpen size={15} style={{ color: project.color }} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium text-white truncate">{project.name}</p>
                    <ChevronRight size={14} className={active ? "text-white/70" : "text-white/20"} />
                  </div>
                  <p className="text-xs text-white/30 truncate mt-0.5">{project.clientName}</p>
                  <div className="flex items-center gap-3 mt-2 text-[11px] text-white/35">
                    <span className="inline-flex items-center gap-1"><CheckSquare size={11} />{project.taskSummary?.total || 0}</span>
                    <span className="inline-flex items-center gap-1"><Users size={11} />{project.assignedPEs?.length || 0}</span>
                    <span className="inline-flex items-center gap-1"><Layers3 size={11} />{project.status === "on_hold" ? "On Hold" : project.status}</span>
                  </div>
                </div>
              </div>
            </Link>
          );
        })}

        <div className="mt-6 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] uppercase tracking-[0.18em] text-white/30">Processes</p>
              <p className="text-sm text-white/45 mt-1">Lists inside this space.</p>
            </div>
            <span className="text-xs text-white/35">{processes.length}</span>
          </div>

          <div className="mt-3 space-y-2">
            <button
              type="button"
              onClick={() => onProcessSelect?.(null)}
              className={`w-full rounded-xl border px-3 py-2 text-left text-sm transition-colors ${
                !selectedProcess
                  ? "border-white/[0.16] bg-white/[0.08] text-white"
                  : "border-white/[0.05] bg-white/[0.02] text-white/65 hover:bg-white/[0.05] hover:text-white"
              }`}
            >
              All Processes
            </button>

            {processes.length === 0 ? (
              <p className="rounded-xl border border-dashed border-white/[0.08] px-3 py-4 text-sm text-white/30">
                No processes yet. Add one from the project header.
              </p>
            ) : (
              processes.map((process) => {
                const active = selectedProcess === process._id;
                return (
                  <button
                    key={process._id}
                    type="button"
                    onClick={() => onProcessSelect?.(process._id)}
                    className={`w-full rounded-xl border px-3 py-2 text-left transition-colors ${
                      active
                        ? "border-white/[0.16] bg-white/[0.08]"
                        : "border-white/[0.05] bg-white/[0.02] hover:bg-white/[0.05]"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: process.color || "#6366f1" }} />
                      <span className="text-sm font-medium text-white">{process.name}</span>
                    </div>
                    {process.description && (
                      <p className="mt-1 text-xs text-white/35 line-clamp-2">{process.description}</p>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>
    </aside>
  );
}
