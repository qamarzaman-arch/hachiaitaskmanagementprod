import React, { useEffect, useState, useCallback } from "react";
import { RotateCcw, Search, ShieldCheck } from "lucide-react";
import AppLayout from "../components/layout/AppLayout";
import TopBar from "../components/layout/TopBar";
import { LoadingScreen, EmptyState, Avatar } from "../components/shared/UIComponents";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import api from "../utils/api";

const getEntityName = (log) => {
  const data = log.afterData || log.beforeData || {};
  if (log.entityType === "task") return data.title || "Task";
  if (log.entityType === "project") return data.name || "Project";
  if (log.entityType === "support_log") return data.description || "Support log";
  if (log.entityType === "user") return data.name || data.email || "User";
  return "Record";
};

const formatAction = (log) => {
  const entity = String(log.entityType || "").replace("_", " ");
  return `${log.action} ${entity}`;
};

export default function LogsPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const { isAdmin } = useAuth();
  const toast = useToast();

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      const { data } = await api.get(`/audit-logs?${params}`);
      setLogs(data.logs || []);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const handleUndo = async (logId) => {
    try {
      await api.post(`/audit-logs/${logId}/undo`);
      toast("Change undone", "success");
      fetchLogs();
    } catch (err) {
      toast(err.response?.data?.message || "Failed to undo change", "error");
    }
  };

  return (
    <AppLayout>
      <TopBar title="Logs" />
      <div className="flex-1 overflow-y-auto">
        <div className="sticky top-0 z-10 bg-surface/90 glass border-b border-white/[0.06] px-6 py-3 flex items-center gap-3 flex-wrap">
          <div className="relative flex-1 min-w-[180px] max-w-sm">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/30" />
            <input
              placeholder="Search logs..."
              className="input pl-8 py-2 h-9 text-sm"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="ml-auto flex items-center gap-2 text-xs text-white/40">
            <ShieldCheck size={14} />
            Changes are tracked across tasks, spaces, users, and issues.
          </div>
        </div>

        <div className="p-6">
          {loading ? (
            <LoadingScreen />
          ) : logs.length === 0 ? (
            <EmptyState
              icon={RotateCcw}
              title="No logs yet"
              description="User changes will appear here once activity starts."
            />
          ) : (
            <div className="space-y-2">
              {logs.map((log) => (
                <div
                  key={log._id}
                  className="card-hover p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-start gap-3">
                    <Avatar name={log.createdBy?.name || "System"} size="sm" />
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-white">{formatAction(log)}</span>
                        <span className="text-xs text-white/40">{getEntityName(log)}</span>
                        {log.undoneAt && (
                          <span className="px-2 py-0.5 rounded-lg text-[11px] bg-green-500/15 text-green-300 border border-green-500/20">
                            Undone
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-white/40 mt-1">
                        By {log.createdBy?.name || "Unknown"} on {new Date(log.createdAt).toLocaleString()}
                      </div>
                    </div>
                  </div>
                  {isAdmin && (
                    <button
                      type="button"
                      disabled={Boolean(log.undoneAt)}
                      onClick={() => handleUndo(log._id)}
                      className="btn-secondary disabled:opacity-50"
                    >
                      <RotateCcw size={14} />
                      Undo
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
