import React, { useEffect, useState } from "react";
import { Loader2, Plus, Sparkles } from "lucide-react";
import { Input, Select, Textarea } from "../shared/UIComponents";
import api from "../../utils/api";
import { useToast } from "../../context/ToastContext";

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

const initialState = {
  title: "",
  description: "",
  process: "",
  status: "pending",
  priority: "medium",
  startDate: "",
  dueDate: "",
  actualDueDate: "",
  estimatedTime: "",
  actualTime: "",
  completionPercent: "",
  latestComment: "",
  assignedTo: "",
  activityType: "",
  projectPhase: "",
  clientName: "",
  ownerOfProject: "",
};

export default function ProjectTaskComposer({ projectId, canCreate, users, clientName = "", ownerOfProject = "", onTaskCreated, processes = [], selectedProcess }) {
  const [isOpen, setIsOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ ...initialState, clientName, ownerOfProject });
  const toast = useToast();

  useEffect(() => {
    setForm((current) => ({ ...current, clientName, ownerOfProject, process: selectedProcess || "" }));
  }, [clientName, ownerOfProject, selectedProcess]);

  if (!canCreate) return null;

  const setField = (key) => (value) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const reset = () => {
    setForm({ ...initialState, clientName, ownerOfProject, process: selectedProcess || "" });
    setIsOpen(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);

    try {
      const payload = {
        ...form,
        projectId,
        taskType: form.activityType || "new_pe_work",
      };

      if (!payload.assignedTo) delete payload.assignedTo;
      if (!payload.startDate) delete payload.startDate;
      if (!payload.dueDate) delete payload.dueDate;
      if (!payload.actualDueDate) delete payload.actualDueDate;
      if (!payload.estimatedTime) delete payload.estimatedTime;
      if (!payload.actualTime) delete payload.actualTime;
      if (!payload.completionPercent) delete payload.completionPercent;
      if (!payload.latestComment) delete payload.latestComment;
      if (!payload.process) delete payload.process;
      if (!payload.activityType) delete payload.activityType;
      if (!payload.projectPhase) delete payload.projectPhase;
      if (!payload.clientName) delete payload.clientName;
      if (!payload.ownerOfProject) delete payload.ownerOfProject;

      const { data } = await api.post("/tasks", payload);
      onTaskCreated?.(data.task);
      toast("Task created", "success");
      reset();
    } catch (err) {
      toast(err.response?.data?.message || "Failed to create task", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="rounded-3xl border border-white/[0.08] bg-[linear-gradient(180deg,rgba(61,90,255,0.14),rgba(255,255,255,0.03))] p-5">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-brand-500/30 bg-brand-500/10 px-3 py-1 text-[11px] uppercase tracking-[0.18em] text-brand-300">
            <Sparkles size={12} />
            Task Creation
          </div>
          <h3 className="mt-3 text-xl font-display font-bold text-white">Create work inside this project</h3>
          <p className="text-sm text-white/40 mt-1">
            New tasks are linked to the current project automatically, so this page stays its own workspace.
          </p>
        </div>
        <button onClick={() => setIsOpen((open) => !open)} className="btn-primary">
          <Plus size={15} />
          {isOpen ? "Close" : "New Task"}
        </button>
      </div>

      {isOpen && (
        <form onSubmit={handleSubmit} className="mt-5 border-t border-white/[0.08] pt-5 space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Input
              label="Task Name"
              required
              placeholder="e.g. Review onboarding prompts"
              value={form.title}
              onChange={(e) => setField("title")(e.target.value)}
            />
            <Select
              label="Assigned User"
              value={form.assignedTo}
              onChange={setField("assignedTo")}
              options={users.map((user) => ({ value: user._id, label: user.name }))}
              placeholder="Unassigned"
            />
          </div>

          <Textarea
            label="Task Description"
            placeholder="Add task details, notes, or acceptance criteria..."
            rows={3}
            value={form.description}
            onChange={(e) => setField("description")(e.target.value)}
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Select
              label="Activity Type"
              value={form.activityType}
              onChange={setField("activityType")}
              options={ACTIVITY_TYPES}
              placeholder="Select activity"
            />
            <Select
              label="Status"
              value={form.status}
              onChange={setField("status")}
              options={[
                { value: "pending", label: "To Do" },
                { value: "in_progress", label: "In Progress" },
                { value: "completed", label: "Done" },
              ]}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Select
              label="Process"
              value={form.process}
              onChange={setField("process")}
              options={processes.map((process) => ({ value: process._id, label: process.name }))}
              placeholder="Select process"
            />
            <Select label="Project Phase" value={form.projectPhase} onChange={setField("projectPhase")} options={PROJECT_PHASES} placeholder="Select phase" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Select
              label="Priority"
              value={form.priority}
              onChange={setField("priority")}
              options={[
                { value: "low", label: "Low" },
                { value: "medium", label: "Medium" },
                { value: "high", label: "High" },
              ]}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Input label="Start Date" type="date" value={form.startDate} onChange={(e) => setField("startDate")(e.target.value)} />
            <Input label="Due Date" type="date" value={form.dueDate} onChange={(e) => setField("dueDate")(e.target.value)} />
            <Input label="Actual Due Date" type="date" value={form.actualDueDate} onChange={(e) => setField("actualDueDate")(e.target.value)} />
            <Input label="Latest Comment" value={form.latestComment} onChange={(e) => setField("latestComment")(e.target.value)} placeholder="Latest update" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Input label="Time Estimate (min)" type="number" value={form.estimatedTime} onChange={(e) => setField("estimatedTime")(e.target.value)} />
            <Input label="Time Taken (min)" type="number" value={form.actualTime} onChange={(e) => setField("actualTime")(e.target.value)} />
            <Input label="Actual Complete (%)" type="number" value={form.completionPercent} onChange={(e) => setField("completionPercent")(e.target.value)} />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input label="Client Name" value={form.clientName} onChange={(e) => setField("clientName")(e.target.value)} />
            <Input label="Owner of Project" value={form.ownerOfProject} onChange={(e) => setField("ownerOfProject")(e.target.value)} />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button type="button" onClick={reset} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary disabled:opacity-50">
              {saving && <Loader2 size={14} className="animate-spin" />}
              Create Task
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
