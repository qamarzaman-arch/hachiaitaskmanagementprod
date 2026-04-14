import React, { useEffect, useState, useMemo } from "react";
import { motion } from "framer-motion";
import {
  Activity, Search, Filter, CheckSquare, FolderOpen,
  Users, AlertTriangle, Trash2, Edit3, Plus, RefreshCw,
  Clock, ChevronDown, RotateCcw,
} from "lucide-react";
import AppLayout from "../components/layout/AppLayout";
import TopBar from "../components/layout/TopBar";
import { Avatar, LoadingScreen } from "../components/shared/UIComponents";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import api from "../utils/api";
import { timeAgo, formatDate } from "../utils/helpers";

const ACTION_CONFIG = {
  CREATE_TASK:    { icon: Plus,       color: "#06d6a0", bg: "bg-green-500/10",  label: "Created task"   },
  UPDATE_TASK:    { icon: Edit3,      color: "#3d5aff", bg: "bg-blue-500/10",   label: "Updated task"   },
  DELETE_TASK:    { icon: Trash2,     color: "#ff4d6d", bg: "bg-red-500/10",    label: "Deleted task"   },
  CREATE_PROJECT: { icon: FolderOpen, color: "#a78bfa", bg: "bg-purple-500/10", label: "Created project" },
  UPDATE_PROJECT: { icon: Edit3,      color: "#ffd166", bg: "bg-yellow-500/10", label: "Updated project" },
  DELETE_PROJECT: { icon: Trash2,     color: "#ff4d6d", bg: "bg-red-500/10",    label: "Deleted project" },
  CREATE_USER:    { icon: Users,      color: "#06d6a0", bg: "bg-green-500/10",  label: "Created user"   },
  UPDATE_USER:    { icon: Edit3,      color: "#3d5aff", bg: "bg-blue-500/10",   label: "Updated user"   },
  DELETE_USER:    { icon: Trash2,     color: "#ff4d6d", bg: "bg-red-500/10",    label: "Deleted user"   },
};

const getActionConfig = (action) =>
  ACTION_CONFIG[action] || { icon: Activity, color: "#8b90a7", bg: "bg-white/[0.06]", label: action };

export default function ActivityPage() {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [actionFilter, setActionFilter] = useState("");
  const [entityFilter, setEntityFilter] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [undoingId, setUndoingId] = useState(null);
  const LIMIT = 30;

  const fetchLogs = async (p = 1) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: p, limit: LIMIT });
      if (actionFilter) params.set("action", actionFilter);
      const { data } = await api.get(`/audit-logs?${params}`);
      setLogs(data.logs || []);
      setTotalPages(data.pagination?.pages || 1);
      setPage(p);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchLogs(1); }, [actionFilter]);

  const filteredLogs = useMemo(() => {
    if (!searchTerm && !entityFilter) return logs;
    return logs.filter((log) => {
      const matchSearch = !searchTerm || [
        log.action,
        log.entityType,
        log.createdBy?.name,
      ].some((v) => v?.toLowerCase().includes(searchTerm.toLowerCase()));
      const matchEntity = !entityFilter || log.entityType === entityFilter;
      return matchSearch && matchEntity;
    });
  }, [logs, searchTerm, entityFilter]);

  // Group by date
  const grouped = useMemo(() => {
    const map = {};
    filteredLogs.forEach((log) => {
      const key = formatDate(log.createdAt, "MMMM d, yyyy");
      if (!map[key]) map[key] = [];
      map[key].push(log);
    });
    return Object.entries(map);
  }, [filteredLogs]);

  const handleUndo = async (logId) => {
    setUndoingId(logId);
    try {
      await api.post(`/audit-logs/${logId}/undo`);
      toast("Action undone successfully", "success");
      fetchLogs(page);
    } catch (e) {
      toast(e.response?.data?.message || "Failed to undo", "error");
    } finally {
      setUndoingId(null);
    }
  };

  const uniqueEntities = [...new Set(logs.map((l) => l.entityType).filter(Boolean))];
  const uniqueActions = [...new Set(logs.map((l) => l.action?.replace(/_(TASK|PROJECT|USER|LOG)$/, "")).filter(Boolean))];

  return (
    <AppLayout>
      <TopBar title="Activity" />
      <div className="flex-1 overflow-hidden flex flex-col">
        {/* Toolbar */}
        <div className="px-6 py-3 border-b border-white/[0.06] bg-surface/80 flex items-center gap-3 flex-wrap">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/30" />
            <input
              type="text"
              placeholder="Search activity..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="input pl-9 py-1.5 h-8 text-xs max-w-[200px]"
            />
          </div>

          <select className="input py-1.5 h-8 text-xs appearance-none max-w-[160px]"
            value={actionFilter} onChange={(e) => setActionFilter(e.target.value)}>
            <option value="">All Actions</option>
            <option value="CREATE_TASK" className="bg-surface-50">Create Task</option>
            <option value="UPDATE_TASK" className="bg-surface-50">Update Task</option>
            <option value="DELETE_TASK" className="bg-surface-50">Delete Task</option>
            <option value="CREATE_PROJECT" className="bg-surface-50">Create Project</option>
            <option value="UPDATE_PROJECT" className="bg-surface-50">Update Project</option>
          </select>

          <select className="input py-1.5 h-8 text-xs appearance-none max-w-[140px]"
            value={entityFilter} onChange={(e) => setEntityFilter(e.target.value)}>
            <option value="">All Types</option>
            {uniqueEntities.map((e) => (
              <option key={e} value={e} className="bg-surface-50">{e}</option>
            ))}
          </select>

          <div className="flex-1" />

          <button onClick={() => fetchLogs(page)}
            className="p-2 rounded-lg hover:bg-white/[0.06] text-white/40 hover:text-white transition-colors">
            <RefreshCw size={14} />
          </button>

          <span className="px-2.5 py-1 rounded-lg bg-white/[0.06] text-white/50 text-xs font-medium">
            {filteredLogs.length} entries
          </span>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <LoadingScreen />
          ) : grouped.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-24 text-center">
              <div className="w-14 h-14 rounded-2xl bg-white/[0.04] border border-white/[0.06] flex items-center justify-center mb-4">
                <Activity size={24} className="text-white/20" />
              </div>
              <p className="text-sm text-white/40">No activity found</p>
            </div>
          ) : (
            <div className="max-w-3xl mx-auto space-y-8">
              {grouped.map(([date, dateLogs]) => (
                <div key={date}>
                  <div className="flex items-center gap-3 mb-4">
                    <span className="text-xs font-semibold text-white/40 uppercase tracking-wider">{date}</span>
                    <div className="flex-1 h-px bg-white/[0.06]" />
                    <span className="text-xs text-white/20">{dateLogs.length}</span>
                  </div>

                  <div className="space-y-2">
                    {dateLogs.map((log, i) => {
                      const cfg = getActionConfig(log.action);
                      const Icon = cfg.icon;
                      const canUndo = isAdmin && !log.undoneAt && ["CREATE_TASK", "DELETE_TASK"].includes(log.action);

                      return (
                        <motion.div
                          key={log._id || log.id}
                          initial={{ opacity: 0, x: -8 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: Math.min(i * 0.02, 0.3) }}
                          className={`flex items-start gap-3 p-3.5 rounded-xl border transition-colors ${
                            log.undoneAt
                              ? "border-white/[0.04] bg-white/[0.01] opacity-50"
                              : "border-white/[0.06] bg-surface-50/50 hover:border-white/[0.12]"
                          }`}
                        >
                          {/* Icon */}
                          <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${cfg.bg}`}>
                            <Icon size={14} style={{ color: cfg.color }} />
                          </div>

                          {/* Content */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-medium text-white">{cfg.label}</span>
                              {log.entityType && (
                                <span className="px-1.5 py-0.5 rounded-md bg-white/[0.06] text-[10px] text-white/40">
                                  {log.entityType}
                                </span>
                              )}
                              {log.undoneAt && (
                                <span className="px-1.5 py-0.5 rounded-md bg-orange-500/15 text-orange-400 text-[10px] font-medium">
                                  Undone
                                </span>
                              )}
                            </div>

                            {log.afterData && Object.keys(log.afterData).length > 0 && (
                              <p className="text-xs text-white/30 mt-0.5 truncate">
                                {Object.entries(log.afterData).slice(0, 3).map(([k, v]) =>
                                  `${k}: ${String(v).slice(0, 30)}`
                                ).join(" · ")}
                              </p>
                            )}

                            <div className="flex items-center gap-2 mt-1">
                              {log.createdBy && (
                                <div className="flex items-center gap-1.5">
                                  <Avatar name={log.createdBy.name} size="sm" />
                                  <span className="text-[11px] text-white/40">{log.createdBy.name}</span>
                                </div>
                              )}
                              <span className="text-[11px] text-white/20">{timeAgo(log.createdAt)}</span>
                            </div>
                          </div>

                          {/* Undo */}
                          {canUndo && (
                            <button
                              onClick={() => handleUndo(log._id || log.id)}
                              disabled={undoingId === (log._id || log.id)}
                              className="p-1.5 rounded-lg hover:bg-white/[0.08] text-white/20 hover:text-white transition-colors flex-shrink-0 disabled:opacity-40"
                              title="Undo"
                            >
                              <RotateCcw size={13} className={undoingId === (log._id || log.id) ? "animate-spin" : ""} />
                            </button>
                          )}
                        </motion.div>
                      );
                    })}
                  </div>
                </div>
              ))}

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-2 pt-4">
                  <button
                    onClick={() => fetchLogs(page - 1)}
                    disabled={page <= 1}
                    className="px-3 py-1.5 rounded-lg bg-white/[0.04] text-white/50 text-xs disabled:opacity-30 hover:bg-white/[0.08] transition-colors"
                  >
                    Previous
                  </button>
                  <span className="text-xs text-white/30">Page {page} of {totalPages}</span>
                  <button
                    onClick={() => fetchLogs(page + 1)}
                    disabled={page >= totalPages}
                    className="px-3 py-1.5 rounded-lg bg-white/[0.04] text-white/50 text-xs disabled:opacity-30 hover:bg-white/[0.08] transition-colors"
                  >
                    Next
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
