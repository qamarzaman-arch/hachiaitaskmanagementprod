import React, { useState, useEffect, useCallback, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Users, Plus, Search, Shield, UserCircle, Trash2, Edit2, Loader2, ToggleLeft, ToggleRight } from "lucide-react";
import AppLayout from "../components/layout/AppLayout";
import TopBar from "../components/layout/TopBar";
import { Modal, Input, Select, Avatar, EmptyState, LoadingScreen, StatCard } from "../components/shared/UIComponents";
import api from "../utils/api";
import { formatDate, timeAgo } from "../utils/helpers";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

const empty = { name: "", email: "", password: "", role: "team_member", isActive: true, department: "" };

const normalizeName = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

const splitFullName = (name) => {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  return {
    firstName: parts[0] || "",
    lastName: parts.slice(1).join(" ") || "",
  };
};

const DEPARTMENT_ORDER = [
  "Sales",
  "RPA Engineer",
  "Prompt Engineer",
  "Tech Team",
  "Finance",
  "Business Analyst",
  "Client",
  "Delivery Manager",
  "Marketing",
  "Unassigned",
];

const getDepartment = (user) => user?.department || "Unassigned";

function UserModal({ isOpen, onClose, user: editUser, onSaved }) {
  const [form, setForm] = useState(empty);
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  useEffect(() => {
    if (!isOpen) return;
    if (editUser) {
      setForm({
        name: editUser.name || "",
        email: editUser.email || "",
        password: "",
        role: editUser.role || "team_member",
        isActive: editUser.isActive !== false,
        department: editUser.department || "",
      });
    } else {
      setForm(empty);
    }
  }, [isOpen, editUser]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form };
      if (editUser && !payload.password) delete payload.password;
      if (editUser) {
        await api.put(`/users/${editUser._id}`, payload);
        toast("User updated", "success");
      } else {
        const { data } = await api.post("/auth/register", payload);
        toast(data?.temporaryPassword ? `User created. Default password: ${data.temporaryPassword}` : "User created", "success");
      }
      onSaved?.();
      onClose();
    } catch (err) {
      toast(err.response?.data?.message || "Failed", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <Modal isOpen={isOpen} onClose={onClose} title={editUser ? "Edit User" : "New User"}>
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            <Input label="Full Name" required placeholder="John Doe" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <Input label="Email" required type="email" placeholder="john@company.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <Input
              label={editUser ? "New Password (leave blank to keep)" : "Password (optional)"}
              type="password"
              placeholder={editUser ? "????????" : "Leave blank for default password"}
              required={false}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
            {!editUser && (
              <p className="text-xs text-white/35">
                If left blank, the account will be created with the default team password.
              </p>
            )}
            <div className="grid grid-cols-2 gap-4">
              <Select label="Role" value={form.role} onChange={(v) => setForm({ ...form, role: v })} options={[
                { value: "team_member", label: "Team Member" },
                { value: "lead", label: "Lead" },
                { value: "manager", label: "Manager" },
              ]} />
              <Select label="Status" value={form.isActive ? "true" : "false"} onChange={(v) => setForm({ ...form, isActive: v === "true" })} options={[{ value: "true", label: "Active" }, { value: "false", label: "Inactive" }]} />
            </div>
            <Select
              label="Department"
              value={form.department}
              onChange={(v) => setForm({ ...form, department: v })}
              options={DEPARTMENT_ORDER.map((dept) => ({ value: dept, label: dept }))}
              placeholder="Select department"
            />
            <div className="flex justify-end gap-3 pt-2 border-t border-white/[0.06]">
              <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
              <button type="submit" disabled={saving} className="btn-primary disabled:opacity-50">
                {saving && <Loader2 size={14} className="animate-spin" />}
                {editUser ? "Save Changes" : "Create User"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </AnimatePresence>
  );
}

export default function UsersPage() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editUser, setEditUser] = useState(null);
  const { user: me } = useAuth();
  const toast = useToast();

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/users");
      setUsers(data.users || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const toggleActive = async (user) => {
    try {
      await api.put(`/users/${user._id}`, { isActive: !user.isActive });
      toast(user.isActive ? "User deactivated" : "User activated", "success");
      fetchUsers();
    } catch {
      toast("Failed", "error");
    }
  };

  const handleDelete = async (id) => {
    if (!confirm("Deactivate this user?")) return;
    try {
      await api.delete(`/users/${id}`);
      toast("User deactivated", "success");
      fetchUsers();
    } catch {
      toast("Failed", "error");
    }
  };

  const usersWithDepartment = useMemo(
    () => users.map((user) => ({ ...user, department: getDepartment(user) })),
    [users]
  );

  const visibleUsers = useMemo(
    () =>
      usersWithDepartment.filter((user) => {
        if (departmentFilter && user.department !== departmentFilter) return false;
        if (!search) return true;
        const query = search.toLowerCase();
        return (
          user.name?.toLowerCase().includes(query) ||
          user.email?.toLowerCase().includes(query) ||
          user.department?.toLowerCase().includes(query)
        );
      }),
    [usersWithDepartment, departmentFilter, search]
  );

  const departments = useMemo(() => {
    const grouped = visibleUsers.reduce((acc, user) => {
      const key = user.department || "Unassigned";
      if (!acc[key]) acc[key] = [];
      acc[key].push(user);
      return acc;
    }, {});

    const ordered = DEPARTMENT_ORDER.filter((department) => grouped[department]?.length)
      .map((department) => ({ department, users: grouped[department] }));

    const remaining = Object.keys(grouped)
      .filter((department) => !DEPARTMENT_ORDER.includes(department))
      .sort()
      .map((department) => ({ department, users: grouped[department] }));

    return [...ordered, ...remaining];
  }, [visibleUsers]);

  const totalDepartments = useMemo(() => new Set(usersWithDepartment.map((u) => u.department)).size, [usersWithDepartment]);
  const activeMembers = useMemo(() => usersWithDepartment.filter((u) => u.isActive).length, [usersWithDepartment]);
  const admins = useMemo(() => usersWithDepartment.filter((u) => ["manager", "lead"].includes(u.role)).length, [usersWithDepartment]);

  return (
    <AppLayout>
      <TopBar title="Team Members" onNewClick={() => { setEditUser(null); setModalOpen(true); }} newLabel="New Team Member" />
      <div className="flex-1 overflow-y-auto">
        <div className="sticky top-0 z-10 bg-surface/90 glass border-b border-white/[0.06] px-6 py-4 space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard title="Team Members" value={visibleUsers.length} icon={null} color="#3d5aff" />
            <StatCard title="Departments" value={totalDepartments} icon={null} color="#06d6a0" />
            <StatCard title="Active" value={activeMembers} icon={null} color="#fbbf24" />
            <StatCard title="Admins" value={admins} icon={null} color="#a78bfa" />
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <div className="relative flex-1 min-w-[240px] max-w-xs">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/30" />
              <input
                placeholder="Search team members..."
                className="input pl-8 py-2 h-9 text-sm"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <span className="text-xs text-white/30 ml-auto">{visibleUsers.length} team members</span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {["", ...DEPARTMENT_ORDER].map((department) => (
              <button
                key={department || "all"}
                onClick={() => setDepartmentFilter(department)}
                className={
                  "px-3 py-1.5 rounded-lg text-sm font-medium transition-colors " +
                  (departmentFilter === department
                    ? "bg-white/[0.1] text-white"
                    : "text-white/40 hover:text-white")
                }
              >
                {department || "All Departments"}
              </button>
            ))}
          </div>
        </div>

        <div className="p-6">
          {loading ? (
            <LoadingScreen />
          ) : visibleUsers.length === 0 ? (
            <EmptyState
              icon={Users}
              title="No team members found"
              action={<button className="btn-primary" onClick={() => setModalOpen(true)}><Plus size={16} />New Team Member</button>}
            />
          ) : (
            <div className="space-y-6">
              {departments.map(({ department, users: departmentUsers }, sectionIndex) => (
                <section key={department} className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-display font-bold text-white">{department}</h3>
                      <p className="text-sm text-white/35">
                        {departmentUsers.length} team member{departmentUsers.length === 1 ? "" : "s"}
                      </p>
                    </div>
                    <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1 text-xs text-white/50">
                      Department
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {departmentUsers.map((u, i) => {
                      const { firstName, lastName } = splitFullName(u.name);

                      return (
                        <motion.div
                          key={u._id}
                          initial={{ opacity: 0, y: 16 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: (sectionIndex * 0.02) + (i * 0.04) }}
                          className="card-hover p-5"
                        >
                          <div className="flex items-start justify-between mb-4">
                            <div className="flex items-center gap-3">
                              <Avatar name={u.name} size="lg" />
                              <div>
                                <div className="flex items-center gap-2">
                                  <p className="font-semibold text-white">{u.name}</p>
                                  {u._id === me?._id && <span className="text-[10px] bg-brand-500/20 text-brand-400 px-1.5 py-0.5 rounded">You</span>}
                                </div>
                                <p className="text-xs text-white/40">{u.email}</p>
                              </div>
                            </div>
                            <div className={`flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs font-medium ${u.role === "manager" ? "bg-purple-500/15 text-purple-400 border border-purple-500/20" : u.role === "lead" ? "bg-amber-500/15 text-amber-400 border border-amber-500/20" : "bg-brand-500/15 text-brand-400 border border-brand-500/20"}`}>
                              {u.role === "manager" ? <Shield size={11} /> : u.role === "lead" ? <Shield size={11} /> : <UserCircle size={11} />}
                              {u.role === "manager" ? "Manager" : u.role === "lead" ? "Lead" : u.department}
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-3 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-3 mb-4">
                            <div>
                              <p className="text-[10px] uppercase tracking-[0.18em] text-white/30">First Name</p>
                              <p className="mt-1 text-sm font-medium text-white">{firstName || "—"}</p>
                            </div>
                            <div>
                              <p className="text-[10px] uppercase tracking-[0.18em] text-white/30">Last Name</p>
                              <p className="mt-1 text-sm font-medium text-white">{lastName || "—"}</p>
                            </div>
                            <div className="col-span-2">
                              <p className="text-[10px] uppercase tracking-[0.18em] text-white/30">Department</p>
                              <p className="mt-1 text-sm font-medium text-brand-300">{u.department}</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3 text-xs text-white/30 mb-4">
                            <span>Joined {formatDate(u.createdAt)}</span>
                            {u.lastLogin && <span>· Last seen {timeAgo(u.lastLogin)}</span>}
                          </div>

                          <div className="flex items-center justify-between pt-3 border-t border-white/[0.06]">
                            <div className="flex items-center gap-1.5">
                              <div className={`w-2 h-2 rounded-full ${u.isActive ? "bg-green-400" : "bg-white/20"}`} />
                              <span className={"text-xs " + (u.isActive ? "text-green-400" : "text-white/30")}>{u.isActive ? "Active" : "Inactive"}</span>
                            </div>
                            {u._id !== me?._id && (
                              <div className="flex items-center gap-1">
                                <button
                                  onClick={() => toggleActive(u)}
                                  className={"p-1.5 rounded-lg transition-colors " + (u.isActive ? "hover:bg-yellow-500/10 text-white/30 hover:text-yellow-400" : "hover:bg-green-500/10 text-white/30 hover:text-green-400")}
                                >
                                  {u.isActive ? <ToggleRight size={15} /> : <ToggleLeft size={15} />}
                                </button>
                                <button onClick={() => { setEditUser(u); setModalOpen(true); }} className="p-1.5 rounded-lg hover:bg-white/[0.06] text-white/30 hover:text-white transition-colors">
                                  <Edit2 size={13} />
                                </button>
                                <button onClick={() => handleDelete(u._id)} className="p-1.5 rounded-lg hover:bg-red-500/10 text-white/20 hover:text-red-400 transition-colors">
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            )}
                          </div>
                        </motion.div>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      </div>
      <UserModal isOpen={modalOpen} onClose={() => setModalOpen(false)} user={editUser} onSaved={fetchUsers} />
    </AppLayout>
  );
}
