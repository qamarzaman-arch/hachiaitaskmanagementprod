import React, { useEffect, useRef, useState } from "react";
import { MessageCircle, X, Send, Sparkles } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import api from "@/utils/api";

const normalizeName = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

const DEPARTMENT_LOOKUP = {
  [normalizeName("Abdul Basit Shaikh")]: "RPA",
  [normalizeName("Ahmed Aslam")]: "Development",
  [normalizeName("Akhila Sana")]: "RPA",
  [normalizeName("Ali Imran")]: "Ops Support",
  [normalizeName("Amna Shaur")]: "RPA",
  [normalizeName("Ashar Abdullah")]: "Team",
  [normalizeName("Ashish Preetham")]: "RPA",
  [normalizeName("Asil Ahmed")]: "RPA",
  [normalizeName("Chaitanya Gorle")]: "Unassigned",
  [normalizeName("Haroon Abbasi")]: "Research",
  [normalizeName("Hassan Ali")]: "RPA",
  [normalizeName("Hassnain Raza")]: "RPA",
  [normalizeName("Husnain Ramzan")]: "Development",
  [normalizeName("Ibrahim Asif")]: "RPA",
  [normalizeName("Jahan Ali")]: "Unassigned",
  [normalizeName("Jayanthi Badveli")]: "RPA",
  [normalizeName("Lahari Penti")]: "RPA",
  [normalizeName("Maaz Mahmood Fazal")]: "RPA",
  [normalizeName("Madhu Sree Ummidi")]: "RPA",
  [normalizeName("Mehreen Arif")]: "RPA",
  [normalizeName("Mohammad Shahmeer")]: "Development",
  [normalizeName("Mohammad Mashood Khan")]: "RPA",
  [normalizeName("Muhammad Uzair")]: "Team",
  [normalizeName("Muhammad Ali")]: "Team",
  [normalizeName("Muhammad Abdullah")]: "Team",
  [normalizeName("Muhammad Daniyal")]: "RPA",
  [normalizeName("Muhammad Shaheryar Hussain")]: "RPA",
  [normalizeName("Muneeb Shahid")]: "BA",
  [normalizeName("Muzamil Hussain")]: "Team",
  [normalizeName("Neehar Konapala")]: "Ops Support",
  [normalizeName("Nehal Ijaz")]: "BA",
  [normalizeName("Nour Altaji")]: "Unassigned",
  [normalizeName("Omar Hassan")]: "BA",
  [normalizeName("Pooja Sri Kankanampati")]: "RPA",
  [normalizeName("Puttaiah Arugunta")]: "Unassigned",
  [normalizeName("Qamar Zaman")]: "RPA",
  [normalizeName("Saadullah Khan Warsi")]: "Development",
  [normalizeName("Salman Noorani")]: "Unassigned",
  [normalizeName("SanaUllah Malik")]: "Development",
  [normalizeName("Sanjana Balaji")]: "Research",
  [normalizeName("Saundarya Jain")]: "BA",
  [normalizeName("shafiq rehman")]: "Ops Support",
  [normalizeName("Shaik Neloufar")]: "RPA",
  [normalizeName("Shehryar Khan")]: "RPA",
  [normalizeName("Sai Sainatha Chittajallu")]: "RPA",
  [normalizeName("Talha Iqbal")]: "Development",
  [normalizeName("Vedika Maheshwari")]: "Development",
  [normalizeName("yasir farooq")]: "Development",
  [normalizeName("Yumna Masood")]: "Team",
  [normalizeName("zeeshan ahmed")]: "Development",
  [normalizeName("Deepa kasula")]: "RPA",
  [normalizeName("Akshith chenreddi")]: "RPA",
  [normalizeName("Muhammad Ibrahim Kamal")]: "Unassigned",
  [normalizeName("Muhammad Waqas Kaleem")]: "Unassigned",
  [normalizeName("Finance HACHIAI")]: "Finance",
  [normalizeName("IT Admin HachiAI")]: "IT/Admin",
  [normalizeName("mehedi Hasan")]: "Unassigned",
  [normalizeName("Nataraj Mehalingam")]: "Unassigned",
  [normalizeName("Talha Gillani")]: "Development",
  [normalizeName("Zeeshan Ahmed")]: "Development",
};

const getDepartment = (name) => DEPARTMENT_LOOKUP[normalizeName(name)] || "Unassigned";

const normalizeBotMessage = (response) => {
  if (!response || typeof response === "string") {
    return { kind: "text", text: response || "" };
  }

  if (response.kind === "dashboard") {
    return {
      kind: "dashboard",
      title: response.title || "Workspace Dashboard",
      subtitle: response.subtitle || "",
      summary: Array.isArray(response.summary) ? response.summary : [],
      insights: Array.isArray(response.insights) ? response.insights : [],
      metrics: Array.isArray(response.metrics) ? response.metrics : [],
      tables: Array.isArray(response.tables) ? response.tables : [],
      highlights: response.highlights || {},
    };
  }

  if (response.kind === "workload") {
    return {
      kind: "workload",
      title: response.title || "Workload",
      subtitle: response.subtitle || "",
      peName: response.peName || "",
      occupancy: response.occupancy ?? 0,
      remainingBandwidth: response.remainingBandwidth ?? 0,
      status: response.status || "",
      projects: Array.isArray(response.projects) ? response.projects : [],
    };
  }

  if (response.kind === "clarification") {
    return {
      kind: "clarification",
      title: response.title || "Clarification needed",
      question: response.question || "Which one do you mean?",
      options: Array.isArray(response.options) ? response.options : [],
    };
  }

  return { kind: "text", text: response.text || response.response || JSON.stringify(response) };
};

const formatValue = (value) => {
  if (value === null || value === undefined || value === "") return "-";
  if (Array.isArray(value)) return value.join(", ");
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
};

const getTableCategory = (title = "") => {
  const normalized = String(title).toLowerCase();
  if (normalized.includes("project")) return "Projects";
  if (normalized.includes("task")) return "Tasks";
  if (normalized.includes("workload")) return "Workloads";
  if (normalized.includes("support") || normalized.includes("issue") || normalized.includes("ticket")) return "Support";
  return "Other";
};

const getTableTone = (category) => {
  switch (category) {
    case "Projects":
      return "from-cyan-400/25 via-sky-400/20 to-transparent";
    case "Tasks":
      return "from-amber-400/25 via-orange-400/20 to-transparent";
    case "Workloads":
      return "from-emerald-400/25 via-teal-400/20 to-transparent";
    case "Support":
      return "from-rose-400/25 via-pink-400/20 to-transparent";
    default:
      return "from-white/15 via-white/10 to-transparent";
  }
};

const CollapsibleTable = ({ table, index, initialOpen = false }) => {
  const [open, setOpen] = useState(initialOpen);

  useEffect(() => {
    setOpen(initialOpen);
  }, [initialOpen, table.title]);

  const category = getTableCategory(table.title);

  return (
    <div className="overflow-hidden rounded-[24px] border border-white/10 bg-white/[0.04] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-2xl">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center justify-between gap-4 px-4 py-3 text-left transition-colors hover:bg-white/5"
      >
        <div>
          <h4 className="text-sm font-semibold text-white">{table.title}</h4>
          <p className="mt-1 text-[11px] text-white/35">Click to expand or collapse</p>
        </div>
        <span className="rounded-full border border-white/10 bg-white/10 px-3 py-1 text-[10px] uppercase tracking-[0.18em] text-white/60 backdrop-blur">
          {open ? "Open" : "Closed"}
        </span>
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key={`${table.title}-${index}-content`}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className="overflow-hidden"
          >
            <div className={`h-[2px] bg-gradient-to-r ${getTableTone(category)}`} />
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-xs">
                <thead className="bg-white/5 text-white/55 uppercase tracking-[0.16em]">
                  <tr>
                    {table.columns?.map((column) => (
                      <th key={column} className="whitespace-nowrap px-4 py-3 font-medium">
                        {column}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {(table.rows || []).map((row, rowIndex) => (
                    <tr key={rowIndex} className="text-white/82">
                      {row.map((cell, cellIndex) => (
                        <td key={cellIndex} className="whitespace-nowrap px-4 py-3 align-top">
                          {formatValue(cell)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const DashboardCard = ({ payload }) => {
  const categories = Array.from(
    new Set((payload.tables || []).map((table) => getTableCategory(table.title)).filter(Boolean))
  );
  const tabOptions = categories.length ? ["All", ...categories] : ["All"];
  const [activeTab, setActiveTab] = useState(tabOptions[0]);

  useEffect(() => {
    setActiveTab(tabOptions[0]);
  }, [payload, tabOptions[0]]);

  const visibleTables =
    activeTab === "All"
      ? payload.tables || []
      : (payload.tables || []).filter((table) => getTableCategory(table.title) === activeTab);
  const metrics = Array.isArray(payload.metrics) ? payload.metrics : [];
  const tables = Array.isArray(payload.tables) ? payload.tables : [];

  const summaryText = payload.summary || [];
  const alerts = Array.isArray(payload.insights) ? [...payload.insights] : [];
  const highlights = payload.highlights || {};

  if (!alerts.length) {
    if (highlights.projects?.length) {
      alerts.push({
        type: "info",
        title: "Top project match",
        text: `${highlights.projects[0].name} (${highlights.projects[0].status}).`,
      });
    }
    if (highlights.tasks?.length) {
      alerts.push({
        type: "info",
        title: "Top task match",
        text: `${highlights.tasks[0].title} (${highlights.tasks[0].status}).`,
      });
    }
    if (highlights.workloads?.length) {
      alerts.push({
        type: "info",
        title: "Busiest Team Member",
        text: `${highlights.workloads[0].peName} (${getDepartment(highlights.workloads[0].peName)}) at ${highlights.workloads[0].totalOccupancy}%.`,
      });
    }
    if (highlights.supportLogs?.length) {
      alerts.push({
        type: "info",
        title: "Recent support item",
        text: `${highlights.supportLogs[0].issueType} (${highlights.supportLogs[0].status}).`,
      });
    }
  }

  return (
    <div className="relative w-full max-w-[92%] overflow-hidden rounded-[32px] border border-white/12 bg-white/[0.06] p-4 text-white shadow-[0_24px_80px_rgba(0,0,0,0.45)] backdrop-blur-2xl">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,255,255,0.12),transparent_35%),radial-gradient(circle_at_bottom_right,rgba(34,211,238,0.12),transparent_34%)]" />
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/40 to-transparent opacity-70" />

      <div className="relative flex items-start justify-between gap-3">
        <div>
          <p className="text-[10px] uppercase tracking-[0.35em] text-white/40">HachiAi Management Tool</p>
          <h4 className="mt-2 text-base font-semibold">{payload.title}</h4>
          {payload.subtitle ? <p className="mt-1 text-xs text-white/50">{payload.subtitle}</p> : null}
        </div>
        <div className="rounded-full border border-white/10 bg-white/10 px-3 py-1 text-[10px] uppercase tracking-[0.18em] text-white/60 backdrop-blur">
          Live
        </div>
      </div>

      {alerts.length ? (
        <div className="relative mt-4 rounded-[28px] border border-white/12 bg-white/[0.05] p-4 shadow-inner shadow-black/20">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <p className="text-[10px] uppercase tracking-[0.3em] text-white/35">Insights</p>
              <h5 className="mt-1 text-sm font-semibold text-white">Key alerts</h5>
            </div>
            <span className="rounded-full border border-white/10 bg-white/10 px-3 py-1 text-[10px] uppercase tracking-[0.18em] text-white/60 backdrop-blur">
              {alerts.length} live
            </span>
          </div>
          <div className="space-y-2">
            {alerts.slice(0, 3).map((item, index) => (
              <div
                key={`${item.title}-${index}`}
                className={`rounded-2xl border px-3 py-2 text-xs text-white/85 shadow-sm ${
                  item.type === "critical"
                    ? "border-red-500/30 bg-red-500/10"
                    : item.type === "warning"
                      ? "border-amber-500/30 bg-amber-500/10"
                      : "border-white/10 bg-white/5"
                }`}
              >
                <p className="font-semibold text-white">{item.title}</p>
                <p className="mt-1 text-white/75">{item.text}</p>
                {item.detail ? <p className="mt-1 text-white/45">{item.detail}</p> : null}
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {metrics.length ? (
        <div className="relative mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
          {metrics.map((metric) => (
            <div
              key={metric.label}
              className="rounded-[22px] border border-white/12 bg-white/[0.05] px-3 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-xl"
            >
              <p className="text-[10px] uppercase tracking-[0.2em] text-white/35">{metric.label}</p>
              <p className="mt-1 text-lg font-semibold text-white">{formatValue(metric.value)}</p>
              {metric.hint ? <p className="mt-1 text-[11px] text-white/50">{metric.hint}</p> : null}
            </div>
          ))}
        </div>
      ) : null}

      {tabOptions.length > 1 ? (
        <div className="relative mt-4 flex flex-wrap gap-2">
          {tabOptions.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`rounded-full border px-4 py-2 text-xs transition-all duration-200 ${
                activeTab === tab
                  ? "border-white/20 bg-white/15 text-white shadow-[0_12px_30px_rgba(56,189,248,0.16)] backdrop-blur"
                  : "border-white/10 bg-white/5 text-white/60 hover:bg-white/10 hover:text-white"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      ) : null}

      {tables.length ? (
        <div className="relative mt-4 space-y-3">
          {visibleTables.map((table, index) => (
            <CollapsibleTable
              key={`${table.title}-${index}`}
              table={table}
              index={index}
              initialOpen={activeTab === "All" ? index === 0 : index === 0}
            />
          ))}
        </div>
      ) : null}

      {summaryText.length ? (
        <div className="relative mt-4 rounded-[24px] border border-white/10 bg-white/[0.04] px-4 py-3 text-xs text-white/60 backdrop-blur-xl">
          {summaryText.join(" ")}
        </div>
      ) : null}
    </div>
  );
};

const CompactWorkloadCard = ({ payload }) => {
  const projectList = (payload.projects || []).filter(Boolean);

  return (
    <div className="relative w-full max-w-[92%] overflow-hidden rounded-[32px] border border-white/12 bg-white/[0.06] p-4 text-white shadow-[0_24px_80px_rgba(0,0,0,0.45)] backdrop-blur-2xl">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,255,255,0.12),transparent_36%),radial-gradient(circle_at_bottom_right,rgba(34,197,94,0.12),transparent_34%)]" />
      <p className="relative text-[10px] uppercase tracking-[0.35em] text-white/40">AI Assistant for HachiAi Management Tool</p>
      <h4 className="relative mt-2 text-base font-semibold">
        {payload.title}
        {payload.peName ? ` · ${getDepartment(payload.peName)}` : ""}
      </h4>
      {payload.subtitle ? <p className="relative mt-1 text-xs text-white/50">{payload.subtitle}</p> : null}

      <div className="relative mt-4 grid grid-cols-2 gap-2">
        <div className="rounded-[22px] border border-white/12 bg-white/[0.05] px-3 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
          <p className="text-[10px] uppercase tracking-[0.2em] text-white/35">Occupancy</p>
          <p className="mt-1 text-xl font-semibold text-white">{formatValue(payload.occupancy)}%</p>
        </div>
        <div className="rounded-[22px] border border-white/12 bg-white/[0.05] px-3 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
          <p className="text-[10px] uppercase tracking-[0.2em] text-white/35">Remaining</p>
          <p className="mt-1 text-xl font-semibold text-white">{formatValue(payload.remainingBandwidth)}% free</p>
        </div>
      </div>

      {payload.status ? (
        <div className="relative mt-3 inline-flex rounded-full border border-white/10 bg-white/10 px-3 py-1 text-[10px] uppercase tracking-[0.18em] text-white/60 backdrop-blur">
          {payload.status}
        </div>
      ) : null}

      {projectList.length ? (
        <div className="relative mt-4">
          <p className="text-[10px] uppercase tracking-[0.3em] text-white/35">Projects</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {projectList.map((project) => (
              <span
                key={project}
                className="rounded-full border border-white/10 bg-white/10 px-3 py-1 text-xs text-white/80 backdrop-blur"
              >
                {project}
              </span>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
};

const ClarificationCard = ({ payload, onPick }) => (
  <div className="relative w-full max-w-[92%] overflow-hidden rounded-[32px] border border-white/12 bg-white/[0.06] p-4 text-white shadow-[0_24px_80px_rgba(0,0,0,0.45)] backdrop-blur-2xl">
    <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,255,255,0.12),transparent_36%),radial-gradient(circle_at_bottom_right,rgba(244,114,182,0.10),transparent_34%)]" />
    <p className="relative text-[10px] uppercase tracking-[0.35em] text-white/40">AI Assistant for HachiAi Management Tool</p>
      <h4 className="relative mt-2 text-base font-semibold">
        {payload.title}
        {payload.peName ? ` · ${getDepartment(payload.peName)}` : ""}
      </h4>
    <p className="relative mt-2 text-sm text-white/75">{payload.question}</p>

    <div className="relative mt-4 flex flex-wrap gap-2">
      {Array.isArray(payload.options) ? payload.options.map((option) => (
        <button
          key={option.value || option.label}
          type="button"
          onClick={() => onPick(option)}
          className="rounded-full border border-white/10 bg-white/10 px-4 py-2 text-left transition-all duration-200 hover:bg-white/15 hover:shadow-[0_10px_28px_rgba(255,255,255,0.08)]"
        >
          <span className="block text-sm font-medium text-white">{option.label}</span>
          {option.hint ? <span className="block text-[11px] text-white/45">{option.hint}</span> : null}
        </button>
      )) : null}
    </div>
  </div>
);

const ChatBot = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    {
      text: "Hello! I'm your AI Assistant for HachiAi Management Tool. Ask me about project status, tasks, support logs, workloads, or team activity.",
      sender: "bot",
      payload: null,
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [isOpen, messages, loading]);

  const sendMessage = async (customMessage = null) => {
    const trimmedInput = (customMessage ?? input).trim();
    if (!trimmedInput) return;

    const userMessage = { text: trimmedInput, sender: "user", payload: null };
    setMessages((prev) => [...prev, userMessage]);
    if (!customMessage) setInput("");
    setLoading(true);

    try {
      const response = await api.post("/chat/send", { message: trimmedInput });
      if (response.data.success && response.data.response) {
        const botPayload = normalizeBotMessage(response.data.response);
        setMessages((prev) => [...prev, { text: botPayload.text || "", sender: "bot", payload: botPayload }]);
      } else {
        throw new Error(response.data.message || "No valid response from AI");
      }
    } catch (error) {
      console.error("Chat Error:", error);
      const rawMessage =
        error.response?.data?.message ||
        error.message ||
        "Sorry, I couldn't process your request. Please try again.";
      const serverMessage = rawMessage === "User not found."
        ? "The chatbot reached the wrong backend or an outdated session. Restart the backend on port 5000, then sign in again."
        : rawMessage;
      setMessages((prev) => [
        ...prev,
        { text: serverMessage, sender: "bot", payload: { kind: "text", text: serverMessage } },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter") {
      sendMessage();
    }
  };

  const renderBotMessage = (payload, fallbackText) => {
    if (!payload || payload.kind !== "dashboard") {
      if (payload?.kind === "workload") {
        return <CompactWorkloadCard payload={payload} />;
      }
      if (payload?.kind === "clarification") {
        return <ClarificationCard payload={payload} onPick={(option) => sendMessage(`What is workload for ${option.value}`)} />;
      }
      return (
        <div className="max-w-[92%] rounded-[24px] border border-white/10 bg-white/10 px-4 py-3 text-sm leading-relaxed text-white shadow-lg backdrop-blur-xl">
          {fallbackText}
        </div>
      );
    }

    return <DashboardCard payload={payload} />;
  };

  return (
    <>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="fixed bottom-6 right-6 z-50 rounded-full border border-white/20 bg-white/10 p-4 text-white shadow-[0_18px_50px_rgba(0,0,0,0.35)] backdrop-blur-xl transition-all duration-200 hover:scale-105 hover:bg-white/15"
        aria-label="Open Chat"
      >
        <MessageCircle size={24} />
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-3xl">
          <div className="absolute inset-0 overflow-hidden">
            <div className="absolute -top-20 left-1/4 h-72 w-72 rounded-full bg-cyan-400/20 blur-[130px]" />
            <div className="absolute bottom-0 right-0 h-80 w-80 rounded-full bg-brand-500/20 blur-[150px]" />
            <div className="absolute top-1/3 left-0 h-60 w-60 rounded-full bg-fuchsia-400/10 blur-[160px]" />
            <div
              className="absolute inset-0 opacity-[0.07]"
              style={{
                backgroundImage:
                  "linear-gradient(rgba(255,255,255,.08) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.08) 1px, transparent 1px)",
                backgroundSize: "48px 48px",
              }}
            />
          </div>

          <div className="relative flex h-full w-full flex-col overflow-hidden border border-white/10 bg-[linear-gradient(180deg,rgba(10,12,20,0.92),rgba(6,8,14,0.86))] text-white shadow-[0_30px_120px_rgba(0,0,0,0.7)]">
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-200/60 to-transparent" />

            <div className="flex items-center justify-between border-b border-white/10 bg-white/[0.04] px-5 py-4 backdrop-blur-2xl sm:px-6">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/15 bg-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] backdrop-blur-xl">
                  <Sparkles size={18} className="text-cyan-300" />
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-[0.35em] text-white/35">AI Assistant for HachiAi Management Tool</p>
                  <h3 className="mt-1 text-lg font-semibold">Workspace Intelligence</h3>
                </div>
              </div>
              <button
                onClick={() => setIsOpen(false)}
                className="rounded-full border border-white/10 bg-white/5 p-2 text-white/70 transition-all duration-200 hover:scale-105 hover:bg-white/10 hover:text-white"
              >
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4 sm:px-6 sm:py-6">
              {Array.isArray(messages) ? messages.map((msg, index) => (
                <div key={index} className={`flex ${msg.sender === "user" ? "justify-end" : "justify-start"}`}>
                  {msg.sender === "user" ? (
                    <div className="max-w-[80%] rounded-3xl border border-white/10 bg-cyan-500/20 px-4 py-3 text-sm text-white shadow-[0_16px_40px_rgba(34,211,238,0.15)] backdrop-blur-xl">
                      {msg.text}
                    </div>
                  ) : (
                    renderBotMessage(msg.payload, msg.text)
                  )}
                </div>
              )) : null}

              {loading && (
                <div className="flex justify-start">
                  <div className="rounded-3xl border border-white/10 bg-white/10 px-4 py-3 text-sm text-white shadow-lg backdrop-blur-xl">
                    Building dashboard...
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            <div className="border-t border-white/10 bg-white/[0.04] p-4 backdrop-blur-2xl sm:p-6">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Ask about projects, tasks, workloads..."
                  className="flex-1 rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-white placeholder-white/45 shadow-inner shadow-black/20 backdrop-blur-xl focus:outline-none focus:border-cyan-300/60 focus:ring-2 focus:ring-cyan-300/20"
                  disabled={loading}
                />
                <button
                  onClick={sendMessage}
                  disabled={loading || !input.trim()}
                  className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-white shadow-[0_14px_30px_rgba(0,0,0,0.25)] backdrop-blur-xl transition-all duration-200 hover:scale-[1.02] hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Send size={16} />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default ChatBot;
