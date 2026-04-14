import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  Settings, User, Lock, Loader2, CheckCircle2, Bell,
  Palette, Moon, Sun, Monitor, Eye, EyeOff, Globe,
} from "lucide-react";
import AppLayout from "../components/layout/AppLayout";
import TopBar from "../components/layout/TopBar";
import { Input, Avatar } from "../components/shared/UIComponents";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import api from "../utils/api";

const THEME_OPTIONS = [
  { id: "dark",   label: "Dark",   icon: Moon,    desc: "Easy on the eyes"          },
  { id: "system", label: "System", icon: Monitor, desc: "Follow OS preference"       },
];

const NOTIFICATION_PREFS = [
  { id: "overdue",   label: "Overdue task alerts",     desc: "Get notified when tasks become overdue" },
  { id: "assigned",  label: "Task assignments",         desc: "When a task is assigned to you"         },
  { id: "comments",  label: "Task comments",            desc: "When someone comments on your task"     },
  { id: "dueToday",  label: "Due today reminders",      desc: "Morning reminder for tasks due today"   },
];

export default function SettingsPage() {
  const { user, updateUser } = useAuth();
  const toast = useToast();
  const [profile, setProfile] = useState({ name: user?.name || "", email: user?.email || "" });
  const [passwords, setPasswords] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPass, setSavingPass] = useState(false);
  const [tab, setTab] = useState("profile");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [notifPrefs, setNotifPrefs] = useState(() => {
    try { return JSON.parse(localStorage.getItem("hachiai_notif_prefs") || "{}"); } catch { return {}; }
  });
  const [appearance, setAppearance] = useState(() => ({
    theme: localStorage.getItem("hachiai_theme") || "dark",
    compactMode: localStorage.getItem("hachiai_compact") === "true",
    showAvatars: localStorage.getItem("hachiai_avatars") !== "false",
  }));

  useEffect(() => {
    setProfile({ name: user?.name || "", email: user?.email || "" });
  }, [user]);

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const { data } = await api.put(`/users/${user._id}`, { name: profile.name, email: profile.email });
      if (data?.user) {
        updateUser(data.user);
        setProfile({ name: data.user.name || "", email: data.user.email || "" });
      }
      toast("Profile updated", "success");
    } catch (err) {
      toast(err.response?.data?.message || "Failed to update", "error");
    } finally { setSavingProfile(false); }
  };

  const handlePasswordSave = async (e) => {
    e.preventDefault();
    if (passwords.newPassword !== passwords.confirmPassword) {
      toast("New passwords do not match", "error"); return;
    }
    if (passwords.newPassword.length < 6) {
      toast("Password must be at least 6 characters", "error"); return;
    }
    setSavingPass(true);
    try {
      const { data } = await api.put("/auth/update-password", {
        currentPassword: passwords.currentPassword,
        newPassword: passwords.newPassword,
      });
      if (data?.token) { localStorage.setItem("hachiai_token", data.token); }
      toast("Password updated successfully", "success");
      setPasswords({ currentPassword: "", newPassword: "", confirmPassword: "" });
    } catch (err) {
      toast(err.response?.data?.message || "Failed to update password", "error");
    } finally { setSavingPass(false); }
  };

  const toggleNotif = (id) => {
    const next = { ...notifPrefs, [id]: !notifPrefs[id] };
    setNotifPrefs(next);
    localStorage.setItem("hachiai_notif_prefs", JSON.stringify(next));
    toast("Notification preference saved", "success");
  };

  const saveAppearance = (key, value) => {
    const next = { ...appearance, [key]: value };
    setAppearance(next);
    localStorage.setItem(`hachiai_${key}`, String(value));
    toast("Appearance saved", "success");
  };

  const TABS = [
    { id: "profile",      icon: User,    label: "Profile"       },
    { id: "security",     icon: Lock,    label: "Security"      },
    { id: "notifications",icon: Bell,    label: "Notifications" },
    { id: "appearance",   icon: Palette, label: "Appearance"    },
  ];

  return (
    <AppLayout>
      <TopBar title="Settings" />
      <div className="flex-1 overflow-y-auto p-6">
        <div className="max-w-2xl mx-auto">
          {/* Tab nav */}
          <div className="flex gap-1 mb-6 bg-white/[0.03] border border-white/[0.06] rounded-xl p-1 flex-wrap">
            {TABS.map(({ id, icon: Icon, label }) => (
              <button key={id} onClick={() => setTab(id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${tab === id ? "bg-white/[0.1] text-white" : "text-white/40 hover:text-white"}`}>
                <Icon size={15} />{label}
              </button>
            ))}
          </div>

          {/* Profile */}
          {tab === "profile" && (
            <motion.div initial={{ opacity:0, y:12 }} animate={{ opacity:1, y:0 }} className="card p-6 space-y-6">
              <div>
                <h2 className="section-title mb-1">Profile</h2>
                <p className="text-sm text-white/40">Update your personal information</p>
              </div>
              <div className="flex items-center gap-4 p-4 bg-white/[0.03] rounded-xl border border-white/[0.06]">
                <Avatar name={user?.name} size="lg" />
                <div>
                  <p className="font-semibold text-white">{user?.name}</p>
                  <p className="text-xs text-white/40">{user?.email}</p>
                  <div className={`mt-1 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg text-xs font-medium ${
                    user?.role === "manager" ? "bg-purple-500/15 text-purple-400"
                    : user?.role === "lead" ? "bg-amber-500/15 text-amber-400"
                    : "bg-brand-500/15 text-brand-400"
                  }`}>
                    {user?.role === "manager" ? "Manager" : user?.role === "lead" ? "Lead" : "Team Member"}
                  </div>
                </div>
              </div>
              <form onSubmit={handleProfileSave} className="space-y-4">
                <Input label="Full Name" required value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} />
                <Input label="Email Address" required type="email" value={profile.email} onChange={(e) => setProfile({ ...profile, email: e.target.value })} />
                <div className="flex justify-end pt-2">
                  <button type="submit" disabled={savingProfile} className="btn-primary disabled:opacity-50">
                    {savingProfile ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
                    {savingProfile ? "Saving..." : "Save Profile"}
                  </button>
                </div>
              </form>
            </motion.div>
          )}

          {/* Security */}
          {tab === "security" && (
            <motion.div initial={{ opacity:0, y:12 }} animate={{ opacity:1, y:0 }} className="card p-6 space-y-6">
              <div>
                <h2 className="section-title mb-1">Security</h2>
                <p className="text-sm text-white/40">Change your account password</p>
              </div>
              <form onSubmit={handlePasswordSave} className="space-y-4">
                <div>
                  <label className="label">Current Password<span className="text-red-400 ml-1">*</span></label>
                  <div className="relative">
                    <input type={showCurrent ? "text" : "password"} placeholder="••••••••" required
                      value={passwords.currentPassword}
                      onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })}
                      className="input pr-10" />
                    <button type="button" onClick={() => setShowCurrent(!showCurrent)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-white/30 hover:text-white transition-colors">
                      {showCurrent ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="label">New Password<span className="text-red-400 ml-1">*</span></label>
                  <div className="relative">
                    <input type={showNew ? "text" : "password"} placeholder="Min. 6 characters" required
                      value={passwords.newPassword}
                      onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
                      className="input pr-10" />
                    <button type="button" onClick={() => setShowNew(!showNew)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-white/30 hover:text-white transition-colors">
                      {showNew ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                  {passwords.newPassword && (
                    <div className="mt-2 flex gap-1">
                      {[1,2,3,4].map((n) => (
                        <div key={n} className={`h-1 flex-1 rounded-full transition-colors ${
                          passwords.newPassword.length >= n * 3
                            ? n <= 1 ? "bg-red-500" : n <= 2 ? "bg-orange-500" : n <= 3 ? "bg-yellow-500" : "bg-green-500"
                            : "bg-white/[0.08]"
                        }`} />
                      ))}
                    </div>
                  )}
                </div>
                <Input label="Confirm New Password" required type="password" placeholder="Repeat new password"
                  value={passwords.confirmPassword}
                  onChange={(e) => setPasswords({ ...passwords, confirmPassword: e.target.value })} />
                {passwords.confirmPassword && passwords.newPassword !== passwords.confirmPassword && (
                  <p className="text-xs text-red-400">Passwords do not match</p>
                )}
                <div className="flex justify-end pt-2">
                  <button type="submit" disabled={savingPass} className="btn-primary disabled:opacity-50">
                    {savingPass ? <Loader2 size={14} className="animate-spin" /> : <Lock size={14} />}
                    {savingPass ? "Updating..." : "Update Password"}
                  </button>
                </div>
              </form>
              <div className="p-4 rounded-xl bg-brand-500/5 border border-brand-500/15">
                <p className="text-xs text-white/40 leading-relaxed">
                  For security, you'll be asked to re-login after changing your password. Use a strong password with at least 8 characters including numbers and symbols.
                </p>
              </div>
            </motion.div>
          )}

          {/* Notifications */}
          {tab === "notifications" && (
            <motion.div initial={{ opacity:0, y:12 }} animate={{ opacity:1, y:0 }} className="card p-6 space-y-6">
              <div>
                <h2 className="section-title mb-1">Notifications</h2>
                <p className="text-sm text-white/40">Control which alerts you receive</p>
              </div>
              <div className="space-y-3">
                {NOTIFICATION_PREFS.map(({ id, label, desc }) => (
                  <div key={id} className="flex items-center justify-between p-4 rounded-xl bg-white/[0.03] border border-white/[0.06] hover:border-white/[0.10] transition-colors">
                    <div>
                      <p className="text-sm font-medium text-white">{label}</p>
                      <p className="text-xs text-white/35 mt-0.5">{desc}</p>
                    </div>
                    <button
                      onClick={() => toggleNotif(id)}
                      className={`relative w-11 h-6 rounded-full transition-colors flex-shrink-0 ${
                        notifPrefs[id] !== false ? "bg-brand-500" : "bg-white/[0.08]"
                      }`}
                    >
                      <span className={`absolute top-1 w-4 h-4 rounded-full bg-white shadow transition-transform ${
                        notifPrefs[id] !== false ? "translate-x-6" : "translate-x-1"
                      }`} />
                    </button>
                  </div>
                ))}
              </div>
              <p className="text-xs text-white/25">
                Notification preferences are stored locally in your browser.
              </p>
            </motion.div>
          )}

          {/* Appearance */}
          {tab === "appearance" && (
            <motion.div initial={{ opacity:0, y:12 }} animate={{ opacity:1, y:0 }} className="space-y-4">
              <div className="card p-6 space-y-5">
                <div>
                  <h2 className="section-title mb-1">Appearance</h2>
                  <p className="text-sm text-white/40">Customize how the app looks</p>
                </div>

                {/* Theme */}
                <div>
                  <label className="label mb-3">Theme</label>
                  <div className="grid grid-cols-2 gap-3">
                    {THEME_OPTIONS.map(({ id, label, icon: Icon, desc }) => (
                      <button
                        key={id}
                        onClick={() => saveAppearance("theme", id)}
                        className={`flex items-center gap-3 p-4 rounded-xl border transition-all text-left ${
                          appearance.theme === id
                            ? "border-brand-500/50 bg-brand-500/10"
                            : "border-white/[0.07] bg-white/[0.02] hover:border-white/[0.14]"
                        }`}
                      >
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                          appearance.theme === id ? "bg-brand-500/30 text-brand-300" : "bg-white/[0.06] text-white/40"
                        }`}>
                          <Icon size={16} />
                        </div>
                        <div>
                          <p className="text-sm font-medium text-white">{label}</p>
                          <p className="text-xs text-white/35">{desc}</p>
                        </div>
                        {appearance.theme === id && (
                          <CheckCircle2 size={16} className="text-brand-400 ml-auto" />
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Compact mode */}
                <div className="flex items-center justify-between p-4 rounded-xl bg-white/[0.03] border border-white/[0.06] hover:border-white/[0.10] transition-colors">
                  <div>
                    <p className="text-sm font-medium text-white">Compact Mode</p>
                    <p className="text-xs text-white/35 mt-0.5">Reduce spacing for more content</p>
                  </div>
                  <button
                    onClick={() => saveAppearance("compactMode", !appearance.compactMode)}
                    className={`relative w-11 h-6 rounded-full transition-colors flex-shrink-0 ${
                      appearance.compactMode ? "bg-brand-500" : "bg-white/[0.08]"
                    }`}
                  >
                    <span className={`absolute top-1 w-4 h-4 rounded-full bg-white shadow transition-transform ${
                      appearance.compactMode ? "translate-x-6" : "translate-x-1"
                    }`} />
                  </button>
                </div>

                {/* Show avatars */}
                <div className="flex items-center justify-between p-4 rounded-xl bg-white/[0.03] border border-white/[0.06] hover:border-white/[0.10] transition-colors">
                  <div>
                    <p className="text-sm font-medium text-white">Show Avatars</p>
                    <p className="text-xs text-white/35 mt-0.5">Display member initials in task lists</p>
                  </div>
                  <button
                    onClick={() => saveAppearance("showAvatars", !appearance.showAvatars)}
                    className={`relative w-11 h-6 rounded-full transition-colors flex-shrink-0 ${
                      appearance.showAvatars ? "bg-brand-500" : "bg-white/[0.08]"
                    }`}
                  >
                    <span className={`absolute top-1 w-4 h-4 rounded-full bg-white shadow transition-transform ${
                      appearance.showAvatars ? "translate-x-6" : "translate-x-1"
                    }`} />
                  </button>
                </div>
              </div>

              <div className="card p-5">
                <h3 className="text-sm font-semibold text-white mb-3">About</h3>
                <div className="space-y-2 text-xs text-white/30">
                  <div className="flex justify-between">
                    <span>Version</span><span className="text-white/50">1.0.0</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Build</span><span className="text-white/50">Production</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Platform</span><span className="text-white/50">HachiAi Management Portal</span>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
