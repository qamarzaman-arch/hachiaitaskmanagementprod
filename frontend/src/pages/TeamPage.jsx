import React, { useEffect, useState, useMemo } from "react";
import { motion } from "framer-motion";
import {
  Users, Search, Mail, Shield, Clock, CheckSquare,
  AlertTriangle, TrendingUp, Calendar, BarChart2,
} from "lucide-react";
import { BarChart, Bar, ResponsiveContainer, XAxis, YAxis, Tooltip, Cell } from "recharts";
import AppLayout from "../components/layout/AppLayout";
import TopBar from "../components/layout/TopBar";
import { Avatar, ProgressBar, LoadingScreen, StatusBadge } from "../components/shared/UIComponents";
import { useAuth } from "../context/AuthContext";
import api from "../utils/api";
import { formatDate, minutesToHours, timeAgo } from "../utils/helpers";

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-surface-100 border border-white/[0.08] rounded-xl p-3 text-xs shadow-card">
      <p className="text-white/50 mb-1">{label}</p>
      {payload.map((p, i) => (
        <div key={i} className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full" style={{ background: p.color || p.fill }} />
          <span className="text-white/70">{p.name}: <b className="text-white">{p.value}</b></span>
        </div>
      ))}
    </div>
  );
};

const ROLE_CONFIG = {
  manager: { label: "Manager", color: "#a78bfa", bg: "bg-purple-500/15 text-purple-400" },
  lead: { label: "Lead", color: "#f59e0b", bg: "bg-amber-500/15 text-amber-400" },
  team_member: { label: "Team Member", color: "#0ea5e9", bg: "bg-brand-500/15 text-brand-400" },
};

export default function TeamPage() {
  const { isAdmin } = useAuth();
  const [users, setUsers] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [viewMode, setViewMode] = useState("grid"); // grid | list
  const [selectedMember, setSelectedMember] = useState(null);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const [usersRes, tasksRes] = await Promise.all([
          api.get("/users/pes"),
          api.get("/tasks?limit=200"),
        ]);
        setUsers(usersRes.data.users || usersRes.data.pes || []);
        setTasks(tasksRes.data.tasks || []);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  // Calculate member stats
  const memberStats = useMemo(() => {
    return users.map((user) => {
      const uid = user._id || user.id;
      const memberTasks = tasks.filter((t) => t.assignedTo?._id === uid);
      const completed = memberTasks.filter((t) => t.status === "completed").length;
      const inProgress = memberTasks.filter((t) => t.status === "in_progress").length;
      const pending = memberTasks.filter((t) => t.status === "pending").length;
      const overdue = memberTasks.filter(
        (t) => t.status !== "completed" && t.dueDate && new Date(t.dueDate) < new Date()
      ).length;
      const totalTime = memberTasks.reduce((a, t) => a + (t.actualTime || 0), 0);
      const completionRate = memberTasks.length > 0 ? Math.round((completed / memberTasks.length) * 100) : 0;

      return {
        ...user,
        _id: uid,
        totalTasks: memberTasks.length,
        completed,
        inProgress,
        pending,
        overdue,
        totalTime,
        completionRate,
        recentTasks: memberTasks.slice(0, 5),
      };
    });
  }, [users, tasks]);

  const filteredMembers = useMemo(() => {
    let list = memberStats;
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      list = list.filter(
        (m) => m.name?.toLowerCase().includes(q) || m.email?.toLowerCase().includes(q)
      );
    }
    if (roleFilter) list = list.filter((m) => m.role === roleFilter);
    return list.sort((a, b) => b.totalTasks - a.totalTasks);
  }, [memberStats, searchTerm, roleFilter]);

  // Summary stats
  const totalMembers = users.length;
  const activeMembers = memberStats.filter((m) => m.totalTasks > 0).length;
  const avgCompletion = memberStats.length > 0
    ? Math.round(memberStats.reduce((a, m) => a + m.completionRate, 0) / memberStats.length)
    : 0;

  // Chart data
  const chartData = filteredMembers.slice(0, 10).map((m) => ({
    name: m.name?.split(" ")[0] || "?",
    Completed: m.completed,
    "In Progress": m.inProgress,
    Pending: m.pending,
  }));

  const stagger = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.05 } } };
  const item = { hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0 } };

  if (loading) return <AppLayout><TopBar title="Team" /><LoadingScreen /></AppLayout>;

  return (
    <AppLayout>
      <TopBar title="Team" />
      <div className="flex-1 overflow-hidden flex flex-col">
        {/* Toolbar */}
        <div className="px-6 py-3 border-b border-white/[0.06] bg-surface/80 flex items-center gap-3 flex-wrap">
          {/* Search */}
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/30" />
            <input
              type="text"
              placeholder="Search members..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="input pl-9 py-1.5 h-8 text-xs max-w-[200px]"
            />
          </div>

          <select className="input py-1.5 h-8 text-xs appearance-none max-w-[150px]"
            value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
            <option value="">All Roles</option>
            <option value="manager" className="bg-surface-50">Manager</option>
            <option value="lead" className="bg-surface-50">Lead</option>
            <option value="team_member" className="bg-surface-50">Team Member</option>
          </select>

          <div className="flex-1" />

          {/* View toggle */}
          <div className="flex items-center gap-1 bg-white/[0.03] border border-white/[0.06] rounded-lg p-0.5">
            <button onClick={() => setViewMode("grid")}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${viewMode === "grid" ? "bg-white/[0.1] text-white" : "text-white/40 hover:text-white"}`}>
              Grid
            </button>
            <button onClick={() => setViewMode("list")}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${viewMode === "list" ? "bg-white/[0.1] text-white" : "text-white/40 hover:text-white"}`}>
              List
            </button>
          </div>

          {/* Stats */}
          <div className="flex items-center gap-3">
            <span className="px-2.5 py-1 rounded-lg bg-brand-500/15 text-brand-300 text-xs font-medium">
              {totalMembers} members
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-green-500/15 text-green-400 text-xs font-medium">
              {activeMembers} active
            </span>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Summary Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { icon: Users, label: "Total Members", value: totalMembers, color: "#3d5aff" },
              { icon: TrendingUp, label: "Active Members", value: activeMembers, color: "#06d6a0" },
              { icon: CheckSquare, label: "Avg Completion", value: `${avgCompletion}%`, color: "#ffd166" },
              { icon: Clock, label: "Total Hours", value: minutesToHours(memberStats.reduce((a, m) => a + m.totalTime, 0)), color: "#a78bfa" },
            ].map(({ icon: Icon, label, value, color }, i) => (
              <motion.div key={label} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className="card p-4">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: `${color}20` }}>
                    <Icon size={14} style={{ color }} />
                  </div>
                  <span className="text-[11px] text-white/40 uppercase tracking-wide">{label}</span>
                </div>
                <p className="text-2xl font-bold font-display text-white">{value}</p>
              </motion.div>
            ))}
          </div>

          {/* Workload Chart */}
          {chartData.length > 0 && (
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="card p-5">
              <h3 className="section-title mb-4">Task Distribution</h3>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={chartData} barSize={24}>
                  <XAxis dataKey="name" tick={{ fill: "#8b90a7", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: "#8b90a7", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip content={<CustomTooltip />} cursor={{ fill: "rgba(255,255,255,0.03)" }} />
                  <Bar dataKey="Pending" fill="#8b90a7" stackId="a" />
                  <Bar dataKey="In Progress" fill="#3d5aff" stackId="a" />
                  <Bar dataKey="Completed" fill="#06d6a0" stackId="a" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
              <div className="flex items-center gap-4 mt-2">
                {[{ c: "#8b90a7", l: "Pending" }, { c: "#3d5aff", l: "In Progress" }, { c: "#06d6a0", l: "Completed" }].map(({ c, l }) => (
                  <div key={l} className="flex items-center gap-1.5 text-xs text-white/40">
                    <span className="w-2 h-2 rounded-full" style={{ background: c }} />{l}
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {/* Team Members */}
          {viewMode === "grid" ? (
            <motion.div variants={stagger} initial="hidden" animate="show"
              className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredMembers.map((member) => {
                const role = ROLE_CONFIG[member.role] || ROLE_CONFIG.team_member;
                return (
                  <motion.div
                    key={member._id}
                    variants={item}
                    className="card-hover p-5 cursor-pointer"
                    onClick={() => setSelectedMember(selectedMember?._id === member._id ? null : member)}
                  >
                    <div className="flex items-center gap-3 mb-4">
                      <Avatar name={member.name} size="lg" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-white truncate">{member.name}</p>
                        <p className="text-xs text-white/40 truncate">{member.email}</p>
                        <span className={`inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-lg text-[10px] font-medium ${role.bg}`}>
                          <Shield size={9} /> {role.label}
                        </span>
                      </div>
                    </div>

                    {/* Stats */}
                    <div className="grid grid-cols-3 gap-2 mb-3">
                      {[
                        { label: "Total", value: member.totalTasks, color: "#3d5aff" },
                        { label: "Done", value: member.completed, color: "#06d6a0" },
                        { label: "Overdue", value: member.overdue, color: "#ff4d6d" },
                      ].map(({ label, value, color }) => (
                        <div key={label} className="text-center p-2 rounded-lg bg-white/[0.03]">
                          <p className="text-lg font-bold font-display" style={{ color }}>{value}</p>
                          <p className="text-[10px] text-white/30">{label}</p>
                        </div>
                      ))}
                    </div>

                    {/* Progress */}
                    <div className="mb-2">
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="text-white/40">Completion</span>
                        <span className="text-white font-semibold">{member.completionRate}%</span>
                      </div>
                      <ProgressBar value={member.completionRate} color="#06d6a0" />
                    </div>

                    {/* Time */}
                    <div className="flex items-center gap-1 text-[11px] text-white/30">
                      <Clock size={10} /> {minutesToHours(member.totalTime)} logged
                      {member.lastLogin && (
                        <span className="ml-auto">Last seen {timeAgo(member.lastLogin)}</span>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </motion.div>
          ) : (
            /* List View */
            <div className="card overflow-hidden">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-white/[0.07]">
                    {["Member", "Role", "Tasks", "Completed", "In Progress", "Overdue", "Completion", "Hours"].map((h) => (
                      <th key={h} className="px-4 py-3 text-left text-[11px] font-medium text-white/30 uppercase tracking-wider">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredMembers.map((member) => {
                    const role = ROLE_CONFIG[member.role] || ROLE_CONFIG.team_member;
                    return (
                      <tr key={member._id}
                        className="border-b border-white/[0.04] hover:bg-white/[0.03] cursor-pointer transition-colors"
                        onClick={() => setSelectedMember(selectedMember?._id === member._id ? null : member)}>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <Avatar name={member.name} size="sm" />
                            <div>
                              <p className="text-sm font-medium text-white">{member.name}</p>
                              <p className="text-[11px] text-white/30">{member.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-0.5 rounded-lg text-[10px] font-medium ${role.bg}`}>{role.label}</span>
                        </td>
                        <td className="px-4 py-3 text-sm text-white font-semibold">{member.totalTasks}</td>
                        <td className="px-4 py-3 text-sm text-green-400 font-semibold">{member.completed}</td>
                        <td className="px-4 py-3 text-sm text-blue-400 font-semibold">{member.inProgress}</td>
                        <td className="px-4 py-3">
                          {member.overdue > 0 ? (
                            <span className="px-2 py-0.5 rounded-lg bg-red-500/15 text-red-400 text-xs font-medium">{member.overdue}</span>
                          ) : (
                            <span className="text-sm text-white/20">0</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <ProgressBar value={member.completionRate} color="#06d6a0" className="flex-1" />
                            <span className="text-xs text-white/50 w-8 text-right">{member.completionRate}%</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-sm text-white/60">{minutesToHours(member.totalTime)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {filteredMembers.length === 0 && (
                <div className="py-12 text-center text-sm text-white/30">No team members found</div>
              )}
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
