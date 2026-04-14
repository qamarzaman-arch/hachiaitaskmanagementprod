import React, { useEffect, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { Loader2 } from "lucide-react";
import { Modal, Input, Textarea, Select } from "../shared/UIComponents";
import api, { bustCache } from "../../utils/api";
import { useToast } from "../../context/ToastContext";
import { useAuth } from "../../context/AuthContext";

const TASK_TYPES = [
  { value: "new_pe_work", label: "New Team Work" },
  { value: "project_work", label: "Project Work" },
  { value: "manual_validation", label: "Manual Validation" },
  { value: "support", label: "Support" },
  { value: "maintenance", label: "Maintenance" },
  { value: "testing", label: "Testing" },
  { value: "debugging", label: "Debugging" },
  { value: "enhancement", label: "Enhancement" },
];

const ACTIVITY_TYPES = [
  { value: "Routine Execution", label: "Routine Execution" },
  { value: "IDW Training", label: "IDW Training" },
  { value: "Testing", label: "Testing" },
  { value: "R&D", label: "R&D" },
  { value: "Improvement", label: "Improvement" },
  { value: "New Change Request", label: "New Change Request" },
  { value: "Bugs Fix", label: "Bugs Fix" },
  { value: "Internal Management", label: "Internal Management" },
  { value: "On Boarding", label: "On Boarding" },
  { value: "parser", label: "parser" },
  { value: "sp", label: "sp" },
  { value: "Demo", label: "Demo" },
  { value: "KT Session", label: "KT Session" },
  { value: "Completion of Project", label: "Completion of Project" },
  { value: "Start of the Project", label: "Start of the Project" },
  { value: "Dev Task", label: "Dev Task" },
  { value: "LLM Parser creation", label: "LLM Parser creation" },
  { value: "LLM Parser Testing", label: "LLM Parser Testing" },
  { value: "Prompt Generation", label: "Prompt Generation" },
  { value: "Process documentation", label: "Process documentation" },
  { value: "post production", label: "post production" },
  { value: "V2 Tool kit", label: "V2 Tool kit" },
  { value: "Issues", label: "Issues" },
];

const PROJECT_PHASES = [
  { value: "Onboarding", label: "Onboarding" },
  { value: "Environment Readiness", label: "Environment Readiness" },
  { value: "Requirements Gathering", label: "Requirements Gathering" },
  { value: "Process Design", label: "Process Design" },
  { value: "RPA Analysis", label: "RPA Analysis" },
  { value: "LLM Prework", label: "LLM Prework" },
  { value: "Design Session", label: "Design Session" },
  { value: "Project Plan", label: "Project Plan" },
  { value: "IDW Training_RPA", label: "IDW Training_RPA" },
  { value: "Internal Testing", label: "Internal Testing" },
  { value: "UAT", label: "UAT" },
  { value: "Go live", label: "Go live" },
  { value: "Post Production", label: "Post Production" },
  { value: "Issues", label: "Issues" },
];

const empty = {
  title: "", description: "", project: "", process: "", assignedTo: "",
  taskType: "new_pe_work", priority: "medium", status: "pending",
  startDate: "", dueDate: "", actualDueDate: "", estimatedTime: "", actualTime: "",
  completionPercent: "", latestComment: "", clientName: "", ownerOfProject: "",
  activityType: "", projectPhase: "",
};

export default function TaskModal({ isOpen, onClose, task, onSaved, fixedProjectId = "", fixedProjectClientName = "", fixedProjectOwnerName = "", hideProjectField = false }) {
  const [form, setForm] = useState(empty);
  const [pes, setPes] = useState([]);
  const [processes, setProcesses] = useState([]);
  const [clientNames, setClientNames] = useState([]);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [loading, setLoading] = useState(false);
  const [formErrors, setFormErrors] = useState({});
  const { isAdmin } = useAuth();
  const toast = useToast();

  useEffect(() => {
    if (!isOpen) return;

    setLoading(true);

    const loadData = async () => {
      try {
        const [pesRes, projectsRes] = await Promise.all([
          api.get("/users/pes"),
          api.get("/projects"),
        ]);

        setPes(pesRes.data.pes.map((x) => ({ value: x._id, label: x.name })));

        const uniqueClients = [...new Set(
          (projectsRes.data.projects || []).map((p) => p.clientName).filter(Boolean)
        )].sort();
        setClientNames(uniqueClients.map((c) => ({ value: c, label: c })));
      } catch (err) {
        console.error("Failed to load data:", err);
      } finally {
        setLoading(false);
      }
    };

    loadData();

    if (task) {
      setForm({
        title: task.title || "",
        description: task.description || "",
        project: fixedProjectId || (task?.project?._id || (typeof task?.project === 'string' ? task?.project : '')) || "",
        process: task?.process?._id || task?.process?.id || (typeof task?.process === 'string' ? task?.process : '') || "",
        assignedTo: task?.assignedTo?._id || (typeof task?.assignedTo === 'string' ? task?.assignedTo : '') || "",
        taskType: task.taskType || "new_pe_work",
        priority: task.priority || "medium",
        status: task.status || "pending",
        completionPercent: task.completionPercent || "",
        startDate: task.startDate ? task.startDate.slice(0, 10) : "",
        dueDate: task.dueDate ? task.dueDate.slice(0, 10) : "",
        actualDueDate: task.actualDueDate ? task.actualDueDate.slice(0, 10) : "",
        estimatedTime: task.estimatedTime || "",
        actualTime: task.actualTime || "",
        latestComment: task.latestComment || "",
        clientName: task.clientName || fixedProjectClientName || "",
        ownerOfProject: task.ownerOfProject || fixedProjectOwnerName || "",
        activityType: task.activityType || "",
        projectPhase: task.projectPhase || "",
      });
    } else {
      setForm({ ...empty, project: fixedProjectId || "", clientName: fixedProjectClientName || "", ownerOfProject: fixedProjectOwnerName || "" });
    }
  }, [fixedProjectId, hideProjectField, isOpen, task?._id]);

  useEffect(() => {
    if (!isOpen) return;

    const activeProjectId = fixedProjectId || form.project;
    if (!activeProjectId) {
      setProcesses([]);
      return;
    }

    api.get(`/processes?project=${activeProjectId}`, { noCache: true })
      .then(({ data }) => setProcesses(data.processes || []))
      .catch((err) => {
        console.error("Failed to load processes:", err);
        setProcesses([]);
      });
  }, [fixedProjectId, form.project, isOpen]);

  const set = (k) => (v) => {
    setForm((f) => ({ ...f, [k]: v }));
    setFormErrors((prev) => ({ ...prev, [k]: "" }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const errors = {};
    if (!form.title.trim()) errors.title = "Task title is required";
    if (!form.assignedTo) errors.assignedTo = "Assignee is required";
    if (!form.status) errors.status = "Status is required";
    if (!form.projectPhase) errors.projectPhase = "Project phase is required";
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    setSaving(true);
    try {
      const payload = { ...form };
      if (!payload.project) delete payload.project;
      if (!payload.process) delete payload.process;
      if (!payload.assignedTo) delete payload.assignedTo;
      if (!payload.startDate) delete payload.startDate;
      if (!payload.dueDate) delete payload.dueDate;
      if (!payload.actualDueDate) delete payload.actualDueDate;
      if (!payload.estimatedTime) delete payload.estimatedTime;
      else payload.estimatedTime = Number(payload.estimatedTime);
      if (!payload.actualTime && payload.actualTime !== 0) delete payload.actualTime;
      else payload.actualTime = Number(payload.actualTime);
      if (payload.completionPercent === "" || payload.completionPercent === null || payload.completionPercent === undefined) {
        delete payload.completionPercent;
      } else {
        payload.completionPercent = Number(payload.completionPercent);
      }
      if (!payload.latestComment) delete payload.latestComment;
      if (!payload.clientName) delete payload.clientName;
      if (!payload.ownerOfProject) delete payload.ownerOfProject;
      if (!payload.activityType) delete payload.activityType;
      if (!payload.projectPhase) delete payload.projectPhase;

      if (task) {
        const { data } = await api.put(`/tasks/${task._id}`, payload);
        bustCache("/tasks", "/dashboard");
        toast("Task updated", "success");
        onSaved?.(data.task, "updated");
      } else {
        const { data } = await api.post("/tasks", payload);
        bustCache("/tasks", "/dashboard");
        toast("Task created", "success");
        onSaved?.(data.task, "created");
      }
      onClose();
    } catch (err) {
      toast(err.response?.data?.message || "Failed to save task", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!task?._id) return;
    if (!window.confirm("Delete this task?")) return;
    setDeleting(true);
    try {
      await api.delete(`/tasks/${task._id}`);
      bustCache("/tasks", "/dashboard");
      toast("Task deleted", "success");
      onSaved?.(task, "deleted");
      onClose();
    } catch (err) {
      toast(err.response?.data?.message || "Failed to delete task", "error");
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <AnimatePresence>
        {isOpen && (
          <Modal isOpen={isOpen} onClose={onClose} title={task ? "Edit Task" : "New Task"} width="max-w-2xl">
            <div className="p-6 flex items-center justify-center">
              <Loader2 size={24} className="animate-spin" />
            </div>
          </Modal>
        )}
      </AnimatePresence>
    );
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <Modal isOpen={isOpen} onClose={onClose} title={task ? "Edit Task" : "New Task"} width="max-w-2xl">
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            <Input label="Task Title" required placeholder="What needs to be done?" value={form.title} onChange={(e) => set("title")(e.target.value)} />
            {formErrors.title && <div className="text-red-400 text-xs mt-1">{formErrors.title}</div>}

            <Select label="Assign To" required value={form.assignedTo} onChange={set("assignedTo")}
              options={pes} placeholder="Unassigned" />
            {formErrors.assignedTo && <div className="text-red-400 text-xs mt-1">{formErrors.assignedTo}</div>}

            <div className="grid grid-cols-3 gap-4">
              <Select label="Task Type" required value={form.taskType} onChange={set("taskType")} options={TASK_TYPES} />
              <Select label="Priority" value={form.priority} onChange={set("priority")} options={[
                { value: "high", label: "🔴 High" },
                { value: "medium", label: "🟡 Medium" },
                { value: "low", label: "🟢 Low" },
              ]} />
              <Select label="Status" required value={form.status} onChange={set("status")} options={[
                { value: "pending", label: "Pending" },
                { value: "in_progress", label: "In Progress" },
                { value: "completed", label: "Completed" },
              ]} />
              {formErrors.status && <div className="text-red-400 text-xs mt-1">{formErrors.status}</div>}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <Select
                label="Process"
                value={form.process}
                onChange={set("process")}
                options={processes.map((process) => ({ value: process._id, label: process.name }))}
                placeholder={processes.length ? "Select process" : "No processes available"}
              />
              <Select label="Project Phase" required value={form.projectPhase} onChange={set("projectPhase")} options={PROJECT_PHASES} placeholder="Select phase" />
              {formErrors.projectPhase && <div className="text-red-400 text-xs mt-1">{formErrors.projectPhase}</div>}
              <Select label="Activity Type" value={form.activityType} onChange={set("activityType")} options={ACTIVITY_TYPES} placeholder="Select activity" />
            </div>

            <Textarea label="Description" rows={3} placeholder="Add details..." value={form.description} onChange={(e) => set("description")(e.target.value)} />

            <div className="grid grid-cols-2 gap-4">
              <Input label="Latest Comment" placeholder="Latest update or note" value={form.latestComment} onChange={(e) => set("latestComment")(e.target.value)} />
              <Input label="Owner of Project" placeholder="Project owner" value={form.ownerOfProject} onChange={(e) => set("ownerOfProject")(e.target.value)} />
            </div>

            <div className="grid grid-cols-4 gap-4">
              <Input label="Start Date" type="date" value={form.startDate} onChange={(e) => set("startDate")(e.target.value)} />
              <Input label="Due Date" type="date" value={form.dueDate} onChange={(e) => set("dueDate")(e.target.value)} />
              <Input label="Actual Due Date" type="date" value={form.actualDueDate} onChange={(e) => set("actualDueDate")(e.target.value)} disabled={!!task} />
              <Select label="Client Name" value={form.clientName} onChange={set("clientName")}
                options={clientNames} placeholder="Select client" />
            </div>

            <div className="grid grid-cols-3 gap-4">
              <Input label="Est. Time (min)" type="number" placeholder="e.g. 120" value={form.estimatedTime} onChange={(e) => set("estimatedTime")(e.target.value)} />
              <Input label="Time Taken (min)" type="number" placeholder="e.g. 90" value={form.actualTime} onChange={(e) => set("actualTime")(e.target.value)} />
              <Input label="Actual Complete (%)" type="number" placeholder="0-100" value={form.completionPercent} onChange={(e) => set("completionPercent")(e.target.value)} />
            </div>

            <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/[0.06]">
              <div>
                {task && isAdmin && (
                  <button type="button" onClick={handleDelete} disabled={deleting} className="btn-secondary">
                    {deleting && <Loader2 size={14} className="animate-spin" />}
                    Delete
                  </button>
                )}
              </div>
              <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
              <button type="submit" disabled={saving} className="btn-primary disabled:opacity-50">
                {saving && <Loader2 size={14} className="animate-spin" />}
                {task ? "Save Changes" : "Create Task"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </AnimatePresence>
  );
}
