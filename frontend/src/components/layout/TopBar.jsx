import React, { useState, useEffect, useRef } from "react";
import { Search, Bell, Plus, Command } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Link } from "react-router-dom";
import GlobalSearch from "../shared/GlobalSearch";
import { timeAgo } from "../../utils/helpers";
import api from "../../utils/api";

// ── Notification Panel ────────────────────────────────────────────
function NotificationPanel({ onClose }) {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const panelRef = useRef(null);

  useEffect(() => {
    const fetchNotifications = async () => {
      try {
        const { data } = await api.get("/tasks?limit=10&status=pending");
        const overdue = (data.tasks || []).filter(
          (t) => t.dueDate && new Date(t.dueDate) < new Date() && t.status !== "completed"
        );
        const dueToday = (data.tasks || []).filter((t) => {
          if (!t.dueDate || t.status === "completed") return false;
          const d = new Date(t.dueDate);
          const today = new Date();
          return d.toDateString() === today.toDateString();
        });

        const notifs = [
          ...overdue.slice(0, 5).map((t) => ({
            id: `overdue-${t._id}`,
            type: "overdue",
            title: "Overdue task",
            body: t.title,
            time: t.dueDate,
            color: "#ff4d6d",
            link: "/tasks",
          })),
          ...dueToday.slice(0, 5).map((t) => ({
            id: `today-${t._id}`,
            type: "today",
            title: "Due today",
            body: t.title,
            time: t.dueDate,
            color: "#ffd166",
            link: "/tasks",
          })),
        ];
        setNotifications(notifs);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    fetchNotifications();
  }, []);

  useEffect(() => {
    const handler = (e) => {
      if (panelRef.current && !panelRef.current.contains(e.target)) onClose();
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [onClose]);

  return (
    <motion.div
      ref={panelRef}
      initial={{ opacity: 0, y: 8, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8, scale: 0.96 }}
      transition={{ type: "spring", damping: 25, stiffness: 300 }}
      className="absolute right-0 top-full mt-2 w-80 bg-surface-50 border border-white/[0.09] rounded-2xl shadow-[0_16px_48px_rgba(0,0,0,0.5)] z-50 overflow-hidden"
    >
      <div className="px-4 py-3 border-b border-white/[0.07] flex items-center justify-between">
        <h3 className="text-sm font-semibold text-white font-display">Notifications</h3>
        {notifications.length > 0 && (
          <span className="px-2 py-0.5 rounded-lg bg-brand-500/20 text-brand-300 text-xs font-bold">
            {notifications.length}
          </span>
        )}
      </div>
      <div className="max-h-[360px] overflow-y-auto">
        {loading ? (
          <div className="py-8 text-center text-xs text-white/30">Loading…</div>
        ) : notifications.length === 0 ? (
          <div className="py-10 text-center">
            <Bell size={24} className="text-white/10 mx-auto mb-2" />
            <p className="text-xs text-white/30">All caught up!</p>
          </div>
        ) : (
          notifications.map((n) => (
            <Link
              key={n.id}
              to={n.link}
              onClick={onClose}
              className="flex items-start gap-3 px-4 py-3 hover:bg-white/[0.04] border-b border-white/[0.04] transition-colors"
            >
              <div className="w-2 h-2 rounded-full mt-1.5 flex-shrink-0" style={{ background: n.color }} />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-white/60">{n.title}</p>
                <p className="text-xs text-white truncate">{n.body}</p>
                <p className="text-[10px] text-white/25 mt-0.5">{timeAgo(n.time)}</p>
              </div>
            </Link>
          ))
        )}
      </div>
      <div className="px-4 py-2.5 border-t border-white/[0.07]">
        <Link to="/tasks" onClick={onClose}
          className="text-xs text-brand-400 hover:text-brand-300 transition-colors">
          View all tasks →
        </Link>
      </div>
    </motion.div>
  );
}

// ── TopBar ────────────────────────────────────────────────────────
export default function TopBar({ title, onNewClick, newLabel }) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [overdueCount, setOverdueCount] = useState(0);

  // Cmd+K / Ctrl+K opens global search
  useEffect(() => {
    const handler = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") { e.preventDefault(); setSearchOpen(true); }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  // Load overdue count for badge (shares cache with NotificationPanel)
  useEffect(() => {
    api.get("/tasks?limit=10&status=pending").then(({ data }) => {
      const count = (data.tasks || []).filter(
        (t) => t.dueDate && new Date(t.dueDate) < new Date()
      ).length;
      setOverdueCount(count);
    }).catch(() => {});
  }, []);

  return (
    <>
      <header className="h-16 border-b border-white/[0.07] bg-surface/80 glass flex items-center gap-4 px-6 flex-shrink-0 sticky top-0 z-10">
        <h1 className="font-display text-lg font-bold text-white flex-1 min-w-0 truncate">{title}</h1>

        {/* Search trigger */}
        <button
          onClick={() => setSearchOpen(true)}
          className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.07] hover:bg-white/[0.07] hover:border-white/[0.12] transition-all text-sm text-white/30 hover:text-white/60 w-44 group"
        >
          <Search size={13} className="flex-shrink-0" />
          <span className="flex-1 text-left text-xs">Search…</span>
          <kbd className="flex items-center gap-0.5 px-1.5 py-0.5 bg-white/[0.06] border border-white/[0.08] rounded text-[10px] font-mono text-white/20 group-hover:text-white/40 transition-colors flex-shrink-0">
            <Command size={9} />K
          </kbd>
        </button>

        {/* Notifications */}
        <div className="relative">
          <button
            onClick={() => setNotifOpen((v) => !v)}
            className="relative p-2 rounded-xl bg-white/[0.04] border border-white/[0.07] hover:bg-white/[0.08] hover:border-white/[0.12] transition-all text-white/40 hover:text-white"
          >
            <Bell size={16} />
            {overdueCount > 0 && (
              <motion.span
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 rounded-full text-[9px] font-bold text-white flex items-center justify-center"
              >
                {overdueCount > 9 ? "9+" : overdueCount}
              </motion.span>
            )}
          </button>
          <AnimatePresence>
            {notifOpen && <NotificationPanel onClose={() => setNotifOpen(false)} />}
          </AnimatePresence>
        </div>

        {/* New Item CTA */}
        {onNewClick && (
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            onClick={onNewClick}
            className="btn-primary"
          >
            <Plus size={15} />
            {newLabel || "New"}
          </motion.button>
        )}
      </header>

      <GlobalSearch isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
}
