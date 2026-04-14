import React, { useEffect, useMemo, useState } from "react";
import { Download, Loader2, Upload } from "lucide-react";
import { Modal, Select } from "../shared/UIComponents";
import api from "../../utils/api";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { importFromExcel, downloadProjectTaskTemplate, normalizeProjectTaskRow } from "../../utils/excel";

const normalizeName = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

export default function ProjectTemplateManager({ projects = [], onImported }) {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [projectId, setProjectId] = useState("");
  const [file, setFile] = useState(null);
  const [pes, setPes] = useState([]);
  const [loadingPes, setLoadingPes] = useState(false);
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    if (!open) return;

    let mounted = true;
    setLoadingPes(true);
    api.get("/users/pes")
      .then(({ data }) => {
        if (!mounted) return;
        setPes(data.pes || []);
      })
      .catch(() => {
        if (!mounted) return;
        setPes([]);
      })
      .finally(() => {
        if (mounted) setLoadingPes(false);
      });

    return () => {
      mounted = false;
    };
  }, [open]);

  useEffect(() => {
    if (open || projectId || !projects[0]?._id) return;
    setProjectId(projects[0]._id);
  }, [open, projectId, projects]);

  const pesLookup = useMemo(() => {
    const map = new Map();
    pes.forEach((person) => {
      map.set(normalizeName(person.name), person._id || person.id);
      map.set(normalizeName(person.email), person._id || person.id);
    });
    return map;
  }, [pes]);

  const selectedProject = projects.find((project) => project._id === projectId);

  const handleDownload = () => {
    downloadProjectTaskTemplate();
  };

  const resolveAssignee = (value) => {
    const normalized = normalizeName(value);
    return pesLookup.get(normalized) || "";
  };

  const normalizeDate = (value) => {
    if (!value) return "";
    const asString = String(value).trim();
    if (!asString) return "";
    const parsed = new Date(asString);
    if (Number.isNaN(parsed.getTime())) return asString;
    return parsed.toISOString();
  };

  const handleImport = async () => {
    if (!projectId) {
      toast("Select a target space first", "error");
      return;
    }
    if (!file) {
      toast("Choose an Excel file to import", "error");
      return;
    }

    setImporting(true);
    try {
      const rows = await importFromExcel(file);
      const normalizedRows = rows
        .map(normalizeProjectTaskRow)
        .filter((row) => row.title);

      if (!normalizedRows.length) {
        toast("No task rows found in the template", "error");
        return;
      }

      let created = 0;
      let unresolvedAssignees = 0;

      for (let index = 0; index < normalizedRows.length; index += 1) {
        const row = normalizedRows[index];
        const assignedTo = resolveAssignee(row.assignedTo);
        if (row.assignedTo && !assignedTo) unresolvedAssignees += 1;

        const payload = {
          title: row.title,
          description: row.description || undefined,
          process: row.process || undefined,
          taskType: row.taskType || "project_work",
          priority: row.priority || "medium",
          status: row.status || "pending",
          projectPhase: row.projectPhase || undefined,
          activityType: row.activityType || undefined,
          assignedTo: assignedTo || undefined,
          startDate: normalizeDate(row.startDate) || undefined,
          dueDate: normalizeDate(row.dueDate) || undefined,
          estimatedTime: row.estimatedTime ? Number(row.estimatedTime) : undefined,
          actualTime: row.actualTime ? Number(row.actualTime) : undefined,
          completionPercent: row.completionPercent ? Number(row.completionPercent) : undefined,
          latestComment: row.latestComment || undefined,
          clientName: row.clientName || selectedProject?.clientName || undefined,
          ownerOfProject: row.ownerOfProject || undefined,
          tags: row.tags.length ? row.tags : undefined,
          projectId,
          position: index,
        };

        Object.keys(payload).forEach((key) => {
          if (payload[key] === undefined || payload[key] === "") {
            delete payload[key];
          }
        });

        await api.post("/tasks", payload);
        created += 1;
      }

      toast(
        unresolvedAssignees > 0
          ? `Imported ${created} tasks. ${unresolvedAssignees} assignee(s) were left unassigned because the name did not match.`
          : `Imported ${created} tasks into ${selectedProject?.name || "the selected space"}.`,
        "success"
      );

      setFile(null);
      setOpen(false);
      onImported?.();
    } catch (err) {
      console.error("Template import failed:", err);
      toast(err.response?.data?.message || "Failed to import template", "error");
    } finally {
      setImporting(false);
    }
  };

  if (!isAdmin) return null;

  return (
    <>
      <div className="flex items-center gap-2 flex-wrap">
        <button onClick={handleDownload} type="button" className="btn-secondary flex items-center gap-2">
          <Download size={15} />
          Download Template
        </button>
        <button onClick={() => setOpen(true)} type="button" className="btn-primary flex items-center gap-2">
          <Upload size={15} />
          Import Template
        </button>
      </div>

      <Modal isOpen={open} onClose={() => setOpen(false)} title="Import Project Template" width="max-w-xl">
        <div className="p-6 space-y-4">
          <p className="text-sm text-white/45 leading-6">
            Download the template, fill your tasks by phase, then import the file into an existing space.
            Each row becomes a task automatically.
          </p>

          <Select
            label="Target Space"
            value={projectId}
            onChange={setProjectId}
            options={projects.map((project) => ({ value: project._id, label: project.name }))}
            placeholder={projects.length ? "Choose a space" : "No spaces available"}
          />

          <div className="rounded-3xl border border-white/[0.08] bg-white/[0.03] p-4">
            <label className="label">Excel File</label>
            <input
              type="file"
              accept=".xlsx,.xls"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="block w-full text-sm text-white/70 file:mr-4 file:rounded-lg file:border-0 file:bg-brand-500 file:px-4 file:py-2 file:text-sm file:font-medium file:text-white hover:file:bg-brand-400"
            />
            <p className="mt-2 text-xs text-white/35">
              Use the downloaded template. If you type an assignee name that matches a team member, it will be linked automatically.
            </p>
          </div>

          <div className="rounded-3xl border border-white/[0.08] bg-white/[0.03] p-4 text-xs text-white/45">
            <p className="font-medium text-white/70 mb-2">Import notes</p>
            <ul className="space-y-1 leading-5">
              <li>• Required field: Task Title</li>
              <li>• Dates should be `YYYY-MM-DD`</li>
              <li>• Phases and activity types are optional, but supported</li>
              <li>• Task Type defaults to `project_work`</li>
            </ul>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-white/[0.06]">
            <button type="button" onClick={() => setOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button
              type="button"
              onClick={handleImport}
              disabled={importing || loadingPes}
              className="btn-primary disabled:opacity-50"
            >
              {importing && <Loader2 size={14} className="animate-spin" />}
              Import Tasks
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}
