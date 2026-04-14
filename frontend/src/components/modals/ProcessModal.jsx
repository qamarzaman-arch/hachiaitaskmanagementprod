import React, { useState, useEffect } from "react";
import { AnimatePresence } from "framer-motion";
import { Loader2 } from "lucide-react";
import { Modal, Input, Textarea, Select } from "../shared/UIComponents";
import api, { bustCache } from "../../utils/api";
import { useToast } from "../../context/ToastContext";

export default function ProcessModal({ isOpen, onClose, onSaved, projects, preselectedProject }) {
  const [form, setForm] = useState({ name: "", description: "", projectId: preselectedProject || "", color: "#6366f1", status: "active" });
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  useEffect(() => {
    if (isOpen) {
      setForm({ name: "", description: "", projectId: preselectedProject || "", color: "#6366f1", status: "active" });
    }
  }, [isOpen, preselectedProject]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.projectId) {
      toast("Name and Space are required", "error");
      return;
    }
    setSaving(true);
    try {
      const { data } = await api.post("/processes", form);
      bustCache("/processes", "/projects");
      toast("Process created successfully", "success");
      onSaved?.(data.process);
      onClose();
    } catch (err) {
      toast(err.response?.data?.message || "Failed to create process", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <Modal isOpen={isOpen} onClose={onClose} title="Create New Process" width="max-w-md">
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            <Input
              label="Process Name"
              required
              placeholder="e.g. Invoicing"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            
            <Select
              label="Space (Project)"
              required
              value={form.projectId}
              onChange={(val) => setForm({ ...form, projectId: val })}
              options={projects.map((p) => ({ value: p._id, label: p.name }))}
              placeholder="Select a Space"
            />

            <Textarea
              label="Description"
              placeholder="Optional description..."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />

            <div className="grid grid-cols-2 gap-4">
              <Select
                label="Status"
                value={form.status}
                onChange={(val) => setForm({ ...form, status: val })}
                options={[
                  { value: "active", label: "Active" },
                  { value: "completed", label: "Completed" },
                  { value: "on_hold", label: "On Hold" },
                ]}
              />
              <div>
                <label className="label">Color</label>
                <input
                  type="color"
                  value={form.color}
                  onChange={(e) => setForm({ ...form, color: e.target.value })}
                  className="w-full h-10 rounded-xl border border-white/[0.08] bg-transparent cursor-pointer p-1"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2 border-t border-white/[0.06]">
              <button type="button" onClick={onClose} className="btn-secondary">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="btn-primary disabled:opacity-50">
                {saving && <Loader2 size={14} className="animate-spin mr-2" />}
                Create Process
              </button>
            </div>
          </form>
        </Modal>
      )}
    </AnimatePresence>
  );
}
