import React, { useEffect, useState, useCallback, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, FolderOpen, Edit2, Trash2, BarChart2, List, Loader2, ExternalLink, Search, MoreHorizontal, Clock, AlertCircle, CheckCircle } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import AppLayout from "../components/layout/AppLayout";
import TopBar from "../components/layout/TopBar";
// Project templates disabled
import { Modal, Input, Textarea, Select, StatusBadge, ProgressBar, Avatar, EmptyState, LoadingScreen } from "../components/shared/UIComponents";
import QuickTasksModal from "../components/shared/QuickTasksModal";
import ProcessModal from "../components/modals/ProcessModal";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import api, { bustCache } from "../utils/api";

const empty = { name: "", clientName: "", description: "", status: "active", initialScope: "", additionalScope: "0", color: "#0ea5e9", startDate: "", endDate: "" };

const PROJECT_TEMPLATES = [];

function ProjectModal({ isOpen, onClose, project, onSaved, initialTemplateId }) {
  const [form, setForm] = useState(empty);
  const [pes, setPes] = useState([]);
  const [selectedPEs, setSelectedPEs] = useState([]);
  const [templateId, setTemplateId] = useState(initialTemplateId || "");
  const [saving, setSaving] = useState(false);
  const [peSearch, setPeSearch] = useState("");
  const [peDropdownOpen, setPeDropdownOpen] = useState(false);
  const toast = useToast();

  useEffect(() => {
    if (!isOpen) return;
    api.get("/users/pes").then(({ data }) => setPes(data.pes));
    if (project) {
      setForm({ name: project.name||"", clientName: project.clientName||"", description: project.description||"", status: project.status||"active", initialScope: project.initialScope||"", additionalScope: project.additionalScope||0, color: project.color||"#3d5aff", startDate: project.startDate?project.startDate.slice(0,10):"", endDate: project.endDate?project.endDate.slice(0,10):"" });
      setSelectedPEs(project.assignedPEs?.map((p) => p._id || p) || []);
      setTemplateId("");
    } else {
      const template = PROJECT_TEMPLATES.find((template) => template.id === initialTemplateId);
      setForm(template ? {
        ...empty,
        clientName: template.clientName,
        description: template.description,
        color: template.color,
      } : empty);
      setSelectedPEs([]);
      setTemplateId(initialTemplateId || "");
    }
  }, [isOpen, project, initialTemplateId]);

  const selectedTemplate = PROJECT_TEMPLATES.find((template) => template.id === templateId);

  const handleSubmit = async (e) => {
    e.preventDefault(); setSaving(true);
    try {
      const payload = { ...form, assignedPEs: selectedPEs };
      if (!payload.startDate) delete payload.startDate;
      if (!payload.endDate) delete payload.endDate;
      payload.initialScope = Number(payload.initialScope);
      payload.additionalScope = Number(payload.additionalScope);
      if (project) {
        await api.put("/projects/" + project._id, payload);
        bustCache("/projects");
        toast("Space updated", "success");
        onSaved?.();
      } else {
        const { data } = await api.post("/projects", payload);
        bustCache("/projects");
        toast("Space created", "success");
        onSaved?.(data.project, templateId);
      }
      onClose();
    } catch (err) {
      toast(err.response?.data?.message || "Failed", "error");
    } finally {
      setSaving(false);
    }
  };
  const togglePE = (id) => setSelectedPEs((p) => p.includes(id)?p.filter((x)=>x!==id):[...p,id]);
  const filteredPEs = pes.filter((pe) =>
    [pe.name, pe.email].filter(Boolean).some((val) => val.toLowerCase().includes(peSearch.toLowerCase()))
  );

  return (
    <AnimatePresence>
      {isOpen && (
        <Modal isOpen={isOpen} onClose={onClose} title={project?"Edit Space":"Create New Space"} width="max-w-2xl">
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <Input label="Space Name" required placeholder="e.g. Client Projects" value={form.name} onChange={(e)=>setForm({...form,name:e.target.value})} />
              <Input label="Description" required placeholder="e.g. All client-related work" value={form.clientName} onChange={(e)=>setForm({...form,clientName:e.target.value})} />
            </div>
            {PROJECT_TEMPLATES.length > 0 && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <Select
                  label="Template"
                  value={templateId}
                  onChange={(value) => {
                    setTemplateId(value);
                    const template = PROJECT_TEMPLATES.find((template) => template.id === value);
                    if (template) {
                      setForm((current) => ({
                        ...current,
                        description: template.description,
                        clientName: template.clientName,
                        color: template.color,
                      }));
                    }
                  }}
                  options={[{ value: "", label: "None" }, ...PROJECT_TEMPLATES.map((template) => ({ value: template.id, label: template.label }))]}
                  placeholder="Choose a template"
                />
              </div>
              <div className="flex items-end">
                {selectedTemplate ? (
                  <div className="rounded-3xl border border-white/[0.08] bg-white/[0.03] p-4 w-full">
                    <p className="text-xs uppercase tracking-[0.2em] text-white/40 mb-2">Template preview</p>
                    <p className="text-sm text-white/70 mb-3">{selectedTemplate.description}</p>
                    <div className="space-y-2">
                      {selectedTemplate.tasks.map((task, index) => (
                        <div key={index} className="text-sm text-white/60">• {task.title}</div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="rounded-3xl border border-white/[0.08] bg-white/[0.03] p-4 w-full text-sm text-white/50">
                    Select a template to preview task lists and ready-to-use structure.
                  </div>
                )}
              </div>
            </div>
            )}
            <Textarea label="Description" placeholder="Space description and purpose..." value={form.description} onChange={(e)=>setForm({...form,description:e.target.value})} />
            <div className="grid grid-cols-3 gap-4">
              <Select label="Status" value={form.status} onChange={(v)=>setForm({...form,status:v})} options={[{value:"active",label:"Active"},{value:"completed",label:"Completed"},{value:"on_hold",label:"On Hold"}]} />
              <Input label="Initial Scope (vendors)" required type="number" placeholder="e.g. 200" value={form.initialScope} onChange={(e)=>setForm({...form,initialScope:e.target.value})} />
              <Input label="Additional Scope" type="number" placeholder="e.g. 30" value={form.additionalScope} onChange={(e)=>setForm({...form,additionalScope:e.target.value})} />
            </div>
            <div className="grid grid-cols-3 gap-4">
              <Input label="Start Date" type="date" value={form.startDate} onChange={(e)=>setForm({...form,startDate:e.target.value})} />
              <Input label="End Date" type="date" value={form.endDate} onChange={(e)=>setForm({...form,endDate:e.target.value})} />
              <div><label className="label">Color</label><input type="color" value={form.color} onChange={(e)=>setForm({...form,color:e.target.value})} className="w-full h-10 rounded-xl border border-white/[0.08] bg-transparent cursor-pointer p-1" /></div>
            </div>
            {pes.length>0 && (
              <div className="relative">
                <label className="label">Assign Team Members</label>
                <button
                  type="button"
                  onClick={() => setPeDropdownOpen((v) => !v)}
                  className="input flex items-center justify-between"
                >
                  <span className="text-sm text-white/70">
                    {selectedPEs.length ? `${selectedPEs.length} selected` : "Select team members"}
                  </span>
                  <span className="text-white/40 text-xs">{peDropdownOpen ? "Close" : "Open"}</span>
                </button>
                {peDropdownOpen && (
                  <div className="absolute z-20 mt-2 w-full rounded-xl border border-white/[0.08] bg-surface-50 shadow-[0_24px_60px_rgba(0,0,0,0.45)]">
                    <div className="p-3 border-b border-white/[0.06]">
                      <input
                        className="input h-9 text-sm"
                        placeholder="Search users..."
                        value={peSearch}
                        onChange={(e) => setPeSearch(e.target.value)}
                      />
                    </div>
                    <div className="max-h-48 overflow-y-auto p-2 space-y-1">
                      {filteredPEs.length === 0 ? (
                        <div className="text-xs text-white/40 px-2 py-3">No matching users</div>
                      ) : (
                        filteredPEs.map((pe)=>(
                          <button
                            key={pe._id}
                            type="button"
                            onClick={() => togglePE(pe._id)}
                            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm transition-all ${
                              selectedPEs.includes(pe._id)
                                ? "bg-brand-500/20 text-brand-300"
                                : "text-white/60 hover:text-white hover:bg-white/[0.05]"
                            }`}
                          >
                            <span className="flex items-center gap-2">
                              <Avatar name={pe.name} size="sm" />
                              {pe.name}
                            </span>
                            <span className="text-xs">{selectedPEs.includes(pe._id) ? "Selected" : "Select"}</span>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
            <div className="flex justify-end gap-3 pt-2 border-t border-white/[0.06]">
              <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
              <button type="submit" disabled={saving} className="btn-primary disabled:opacity-50">
                {saving&&<Loader2 size={14} className="animate-spin mr-2"/>}{project?"Save Changes":"Create Space"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </AnimatePresence>
  );
}

export default function ProjectsPage() {
  const navigate = useNavigate();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [view, setView] = useState("grid");
  const [modalOpen, setModalOpen] = useState(false);
  const [editProject, setEditProject] = useState(null);
  const [initialTemplateId, setInitialTemplateId] = useState("");
  const [quickOpen, setQuickOpen] = useState(false);
  const [processModalOpen, setProcessModalOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const { isAdmin } = useAuth();
  const toast = useToast();

  const fetchProjects = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await api.get("/projects"+(statusFilter?"?status="+statusFilter:""));
      setProjects(data.projects || []);
      setError(null);
    } catch (err) {
      console.error("Failed to fetch projects:", err);
      setError(err.response?.data?.message || "Failed to load projects. Please try again.");
      setProjects([]);
      if (err.response?.status !== 401) {
        toast("Failed to load projects", "error");
      }
    } finally {
      setLoading(false);
    }
  }, [statusFilter, toast]);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  const handleSearch = () => {
    setSearchQuery(searchTerm.trim());
  };

  const filteredProjects = useMemo(() => {
    if (!searchQuery) return projects;
    const query = searchQuery.toLowerCase();
    return projects.filter((project) => {
      return [project.name, project.clientName, project.description]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(query));
    });
  }, [projects, searchQuery]);

  const handleDelete = async (id) => {
    if (!confirm("Delete this project?")) return;
    try { await api.delete("/projects/"+id); bustCache("/projects"); toast("Project deleted","success"); fetchProjects(); }
    catch { toast("Failed to delete","error"); }
  };

  const handleProjectCreated = async () => {};

  return (
    <AppLayout>
      <div className="flex-1 overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 z-10 bg-surface/95 backdrop-blur-sm border-b border-white/[0.06]">
          <div className="px-6 py-4">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-2xl font-display font-bold text-white">Spaces</h1>
                <p className="text-sm text-white/60 mt-1">Organize your work into spaces and lists</p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {isAdmin && (
                  <>
                    <button
                      onClick={() => {setEditProject(null); setInitialTemplateId(""); setModalOpen(true);}}
                      className="btn-primary flex items-center gap-2"
                    >
                      <Plus size={16} />
                      New Space
                    </button>
                    <button
                      onClick={() => setProcessModalOpen(true)}
                      className="btn-primary flex items-center gap-2"
                    >
                      <Plus size={16} />
                      Add Process
                    </button>
                  </>
                )}
                <button type="button" className="btn-quick" onClick={() => setQuickOpen(true)}>
                  Quick Tasks
                </button>
              </div>
            </div>

            {/* Filters and Search */}
            <div className="flex items-center gap-4 mt-6">
              <div className="flex items-center gap-2">
              <div className="relative flex items-center gap-2 bg-white/[0.04] border border-white/[0.08] rounded-lg px-3 py-2">
                <Search size={16} className="text-white/40" />
                <input
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setSearchQuery(e.target.value.trim());
                  }}
                  type="text"
                  placeholder="Search projects..."
                  className="flex-1 bg-transparent text-sm text-white placeholder-white/40 focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={handleSearch}
                className="btn-secondary px-4 py-2"
              >
                Search
              </button>
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => { setSearchTerm(""); setSearchQuery(""); }}
                  className="btn-secondary px-4 py-2"
                >
                  Clear
                </button>
              )}
            </div>

              <div className="flex items-center gap-2">
                {["","active","completed","on_hold"].map((s) => (
                  <button
                    key={s}
                    onClick={() => setStatusFilter(s)}
                    className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                      statusFilter === s
                        ? "bg-brand-500 text-white shadow-sm"
                        : "text-white/60 hover:text-white hover:bg-white/[0.05]"
                    }`}
                  >
                    {s === "" ? "All" : s === "on_hold" ? "On Hold" : s.charAt(0).toUpperCase() + s.slice(1)}
                  </button>
                ))}
              </div>

              <div className="ml-auto flex items-center gap-2">
                <button
                  onClick={() => setView("grid")}
                  className={`p-2 rounded-lg transition-colors ${
                    view === "grid" ? "bg-brand-500/20 text-brand-400" : "text-white/40 hover:text-white"
                  }`}
                >
                  <BarChart2 size={16} />
                </button>
                <button
                  onClick={() => setView("list")}
                  className={`p-2 rounded-lg transition-colors ${
                    view === "list" ? "bg-brand-500/20 text-brand-400" : "text-white/40 hover:text-white"
                  }`}
                >
                  <List size={16} />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="p-6">
          {loading ? (
            <LoadingScreen />
          ) : error ? (
            <EmptyState
              icon={FolderOpen}
              title="Failed to load spaces"
              description={error}
              action={
                <button
                  onClick={() => fetchProjects()}
                  className="btn-primary flex items-center gap-2 mt-4"
                >
                  <Plus size={16} />
                  Try Again
                </button>
              }
            />
          ) : filteredProjects.length === 0 ? (
            <EmptyState
              icon={FolderOpen}
              title={searchQuery ? "No matching spaces" : "No spaces yet"}
              description={searchQuery ? "Try a different search term or clear your filter." : "Create your first space to organize your work"}
              action={
                isAdmin && (
                  <button
                    className="btn-primary flex items-center gap-2"
                    onClick={() => {setEditProject(null); setModalOpen(true);}}
                  >
                    <Plus size={16} />
                    Create Space
                  </button>
                )
              }
            />
          ) : view === "grid" ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-6">
              {filteredProjects.map((p, i) => (
                <motion.div
                  key={p._id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                  onClick={() => navigate(`/projects/${p._id}`)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && navigate(`/projects/${p._id}`)}
                  className="group cursor-pointer bg-white/[0.02] border border-white/[0.06] rounded-xl p-6 hover:bg-white/[0.04] hover:border-white/[0.1] transition-all duration-200"
                >
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-12 h-12 rounded-xl flex items-center justify-center shadow-sm"
                        style={{ background: `${p.color}15`, border: `1px solid ${p.color}30` }}
                      >
                        <FolderOpen size={20} style={{ color: p.color }} />
                      </div>
                      <div>
                        <h3 className="font-semibold text-white text-lg leading-tight">{p.name}</h3>
                        <p className="text-sm text-white/60">{p.clientName}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={p.status} />
                      <button onClick={(e) => e.stopPropagation()} className="opacity-0 group-hover:opacity-100 p-1 rounded-lg hover:bg-white/[0.05] transition-opacity">
                        <MoreHorizontal size={14} className="text-white/40" />
                      </button>
                    </div>
                  </div>

                  {p.description && (
                    <p className="text-sm text-white/70 mb-4 line-clamp-2">{p.description}</p>
                  )}

                  {/* Progress */}
                  <div className="mb-4">
                    <div className="flex items-center justify-between text-sm mb-2">
                      <span className="text-white/60">Progress</span>
                      <span className="text-white font-medium">{p.completionPercentage}%</span>
                    </div>
                    <ProgressBar value={p.completionPercentage} color={p.color} className="h-2" />
                    <div className="flex justify-between text-xs text-white/50 mt-1">
                      <span>{p.completedScope} completed</span>
                      <span>{p.remainingScope} remaining</span>
                    </div>
                  </div>

                  {/* Task Summary */}
                  {p.taskSummary && (
                    <div className="grid grid-cols-3 gap-2 mb-4">
                      {[
                        { k: "pending", c: "#fbbf24", l: "To Do", icon: Clock },
                        { k: "in_progress", c: "#0ea5e9", l: "In Progress", icon: AlertCircle },
                        { k: "completed", c: "#10b981", l: "Done", icon: CheckCircle }
                      ].map(({ k, c, l, icon: Icon }) => (
                        <div key={k} className="text-center p-2 rounded-lg bg-white/[0.02]">
                          <Icon size={14} className="mx-auto mb-1" style={{ color: c }} />
                          <div className="text-lg font-bold" style={{ color: c }}>{p.taskSummary[k] || 0}</div>
                          <div className="text-xs text-white/50">{l}</div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Team & Actions */}
                  <div className="flex items-center justify-between pt-4 border-t border-white/[0.06]">
                    <div className="flex -space-x-2">
                      {p.assignedPEs?.slice(0, 3).map((pe) => (
                        <Avatar key={pe._id} name={pe.name} size="sm" className="border-2 border-surface" />
                      ))}
                      {p.assignedPEs?.length > 3 && (
                        <div className="w-8 h-8 rounded-full bg-white/[0.1] border-2 border-surface flex items-center justify-center">
                          <span className="text-xs text-white/60">+{p.assignedPEs.length - 3}</span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={(e) => { e.preventDefault(); e.stopPropagation(); navigate(`/projects/${p._id}`); }}
                        className="p-2 rounded-lg hover:bg-brand-500/10 text-white/40 hover:text-brand-400 transition-colors"
                        title="Open project"
                        type="button"
                      >
                        <ExternalLink size={14} />
                      </button>
                      {isAdmin && (
                        <>
                          <button
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setEditProject(p);
                              setModalOpen(true);
                            }}
                            className="p-2 rounded-lg hover:bg-white/[0.05] text-white/40 hover:text-white transition-colors"
                            title="Edit project"
                          >
                            <Edit2 size={14} />
                          </button>
                          <button
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              handleDelete(p._id);
                            }}
                            className="p-2 rounded-lg hover:bg-red-500/10 text-white/40 hover:text-red-400 transition-colors"
                            title="Delete project"
                          >
                            <Trash2 size={14} />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          ) : (
            /* List View */
            <div className="bg-white/[0.02] border border-white/[0.06] rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-white/[0.06]">
                <h3 className="font-semibold text-white">All Spaces</h3>
              </div>
              <div className="divide-y divide-white/[0.06]">
                {filteredProjects.map((p, i) => (
                  <motion.div
                    key={p._id}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.03 }}
                    onClick={() => navigate(`/projects/${p._id}`)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && navigate(`/projects/${p._id}`)}
                    className="px-6 py-4 hover:bg-white/[0.02] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-4">
                      <div
                        className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0"
                        style={{ background: `${p.color}15` }}
                      >
                        <FolderOpen size={16} style={{ color: p.color }} />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-3 mb-1">
                          <h4 className="font-medium text-white truncate">{p.name}</h4>
                          <StatusBadge status={p.status} />
                        </div>
                        <p className="text-sm text-white/60 truncate">{p.clientName}</p>
                      </div>

                      <div className="flex items-center gap-6 text-sm">
                        <div className="text-center">
                          <div className="text-white font-medium">{p.completionPercentage}%</div>
                          <div className="text-white/50">Progress</div>
                        </div>

                        <div className="text-center">
                          <div className="text-white font-medium">{p.taskSummary?.total || 0}</div>
                          <div className="text-white/50">Tasks</div>
                        </div>

                        <div className="flex -space-x-1">
                          {p.assignedPEs?.slice(0, 3).map((pe) => (
                            <Avatar key={pe._id} name={pe.name} size="sm" className="border border-surface" />
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          onClick={(e) => { e.preventDefault(); e.stopPropagation(); navigate(`/projects/${p._id}`); }}
                          className="p-2 rounded-lg hover:bg-brand-500/10 text-white/40 hover:text-brand-400 transition-colors"
                          type="button"
                        >
                          <ExternalLink size={14} />
                        </button>
                        {isAdmin && (
                          <button
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setEditProject(p);
                              setModalOpen(true);
                            }}
                            className="p-2 rounded-lg hover:bg-white/[0.05] text-white/40 hover:text-white transition-colors"
                            title="Edit project"
                            type="button"
                          >
                            <Edit2 size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <ProjectModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        project={editProject}
        initialTemplateId={initialTemplateId}
        onSaved={(project) => {
          fetchProjects();
          if (project) handleProjectCreated(project);
        }}
      />
      <ProcessModal
        isOpen={processModalOpen}
        onClose={() => setProcessModalOpen(false)}
        projects={projects}
        onSaved={(process) => {
          // fetchProjects(); // Projects handle processes lightly via relation if needed, or trigger global reload
        }}
      />
      <QuickTasksModal isOpen={quickOpen} onClose={() => setQuickOpen(false)} />
    </AppLayout>
  );
}
