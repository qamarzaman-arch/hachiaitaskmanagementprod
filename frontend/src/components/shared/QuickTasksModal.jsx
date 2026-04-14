import React, { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Loader2, Sparkles } from "lucide-react";
import { Modal } from "./UIComponents";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import api from "../../utils/api";

const normalize = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

const parseDateValue = (value) => {
  if (!value) return null;
  const text = String(value).trim();
  if (!text) return null;
  const lower = text.toLowerCase();
  if (["tbd", "na", "n/a", "none"].includes(lower)) return null;
  const today = new Date();
  if (lower === "today") return today;
  if (lower === "tomorrow") {
    const next = new Date(today);
    next.setDate(today.getDate() + 1);
    return next;
  }
  const parsed = new Date(text);
  if (!Number.isNaN(parsed.getTime())) return parsed;
  return null;
};

const parseEstimateMinutes = (value) => {
  if (value === undefined || value === null) return null;
  const text = String(value).trim().toLowerCase();
  if (!text) return null;
  if (["tbd", "na", "n/a", "none"].includes(text)) return null;
  const hoursMatch = text.match(/^(\d+(?:\.\d+)?)\s*h$/);
  if (hoursMatch) return Math.round(Number(hoursMatch[1]) * 60);
  const minutesMatch = text.match(/^(\d+(?:\.\d+)?)\s*m$/);
  if (minutesMatch) return Math.round(Number(minutesMatch[1]));
  const asNumber = Number(text);
  if (!Number.isNaN(asNumber)) return Math.round(asNumber);
  return null;
};

const splitDateAndEstimate = (value) => {
  if (!value) return { date: null, estimate: null };
  const text = String(value).trim();
  if (!text) return { date: null, estimate: null };
  const parts = text.split(/\s+/);
  if (parts.length <= 1) return { date: parseDateValue(text), estimate: null };
  const maybeEstimate = parts[parts.length - 1];
  const estimate = parseEstimateMinutes(maybeEstimate);
  if (estimate !== null) {
    const datePart = parts.slice(0, -1).join(" ");
    return { date: parseDateValue(datePart), estimate };
  }
  return { date: parseDateValue(text), estimate: null };
};

const parseLines = (raw) =>
  raw
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => line.split(",").map((cell) => cell.trim()))
    .filter((parts) => parts.length >= 4);

export default function QuickTasksModal({ isOpen, onClose }) {
  const [value, setValue] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [projects, setProjects] = useState([]);
  const [users, setUsers] = useState([]);
  const { user, isAdmin } = useAuth();
  const toast = useToast();

  useEffect(() => {
    if (!isOpen) return;
    setSaving(false);
    Promise.all([
      api.get("/projects"),
      api.get(isAdmin ? "/users" : "/users/pes"),
    ]).then(([projectRes, userRes]) => {
      setProjects(projectRes.data.projects || []);
      const list = isAdmin ? userRes.data.users : userRes.data.pes;
      setUsers(list || []);
    });
  }, [isOpen, isAdmin]);

  const lookup = useMemo(() => {
    const projectByName = new Map();
    projects.forEach((project) => {
      projectByName.set(normalize(project.name), project);
      projectByName.set(normalize(project.clientName), project);
    });
    const userByName = new Map();
    users.forEach((member) => {
      userByName.set(normalize(member.name), member);
      userByName.set(normalize(member.email), member);
    });
    if (user) {
      userByName.set(normalize(user.name), user);
      userByName.set(normalize(user.email), user);
    }
    return { projectByName, userByName };
  }, [projects, users, user]);

  const findProject = (name) => {
    const key = normalize(name);
    if (!key) return null;
    if (lookup.projectByName.has(key)) return lookup.projectByName.get(key);
    return projects.find(
      (project) =>
        normalize(project.name).includes(key) ||
        normalize(project.clientName).includes(key)
    );
  };

  const findUser = (name) => {
    const key = normalize(name);
    if (!key) return null;
    if (lookup.userByName.has(key)) return lookup.userByName.get(key);
    return users.find(
      (member) =>
        normalize(member.name).includes(key) ||
        normalize(member.email).includes(key)
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    const lines = parseLines(value);
    if (lines.length === 0) {
      setError("Add at least one task line");
      return;
    }

    setSaving(true);
    let created = 0;
    const errors = [];

    for (const parts of lines) {
      const [projectName, assigneeName, title, dueDateRaw, startDateRaw, estimateRaw] = parts;
      const project = findProject(projectName);
      if (!project) {
        errors.push(`Project not found: ${projectName}`);
        continue;
      }
      const assignee = findUser(assigneeName);
      if (!assignee) {
        errors.push(`Assignee not found: ${assigneeName}`);
        continue;
      }

      let dueDate = parseDateValue(dueDateRaw);
      let startDate = null;
      let estimate = null;

      if (parts.length >= 6) {
        startDate = parseDateValue(startDateRaw);
        estimate = parseEstimateMinutes(estimateRaw);
      } else if (parts.length === 5) {
        const split = splitDateAndEstimate(startDateRaw);
        dueDate = dueDate || split.date;
        estimate = split.estimate ?? parseEstimateMinutes(startDateRaw);
      } else if (parts.length === 4) {
        const split = splitDateAndEstimate(dueDateRaw);
        dueDate = split.date;
        estimate = split.estimate;
      }

      const payload = {
        title,
        projectId: project._id,
        assignedTo: assignee._id || assignee.id,
        status: "pending",
        taskType: "project_work",
      };
      if (dueDate) payload.dueDate = dueDate.toISOString();
      if (startDate) payload.startDate = startDate.toISOString();
      if (estimate !== null) payload.estimatedTime = estimate;

      try {
        await api.post("/tasks", payload);
        created += 1;
      } catch (err) {
        errors.push(err.response?.data?.message || `Failed to create task: ${title}`);
      }
    }

    if (created > 0) {
      toast(created === 1 ? "Task created successfully" : `${created} tasks created successfully`, "success");
      setValue("");
      onClose();
    }
    if (errors.length) {
      setError(errors.join(", "));
    }
    setSaving(false);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <Modal isOpen={isOpen} onClose={onClose} title="Quick Tasks" width="max-w-2xl">
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-4 text-sm text-white/60">
              <div className="flex items-start gap-3">
                <div className="h-9 w-9 rounded-xl bg-brand-500/15 border border-brand-500/20 flex items-center justify-center text-brand-300">
                  <Sparkles size={16} />
                </div>
                <div className="space-y-1">
                  <div className="text-xs uppercase tracking-[0.2em] text-white/40">Format</div>
                  <div className="text-white/80">Project Name, Assignee, Task Title, Due Date, Start Date, Time Estimate</div>
                  <div className="text-white/40">If you skip Start Date, just provide: Project, Assignee, Title, Due Date, Time Estimate</div>
                </div>
              </div>
            </div>
            {error && <div className="text-red-400 text-sm">{error}</div>}

            <textarea
              className="input min-h-[180px] text-sm leading-6"
              placeholder={`Project Name, Assignee, Task Title, Due Date, Start Date, Time Estimate
Management Tool Enhancement, Qamar Zaman, Implement "Create quick task" button to accept structured CSV output, Tomorrow, 4h`}
              value={value}
              onChange={(e) => setValue(e.target.value)}
            />

            <div className="flex justify-end gap-3 pt-2 border-t border-white/[0.06]">
              <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
              <button type="submit" disabled={saving} className="btn-primary disabled:opacity-50">
                {saving && <Loader2 size={14} className="animate-spin" />}
                Create Tasks
              </button>
            </div>
          </form>
        </Modal>
      )}
    </AnimatePresence>
  );
}
