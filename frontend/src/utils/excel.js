import * as XLSX from "xlsx";

const TASK_TEMPLATE_COLUMNS = [
  "Task Title",
  "Description",
  "Process",
  "Task Type",
  "Priority",
  "Status",
  "Project Phase",
  "Activity Type",
  "Assigned To",
  "Start Date",
  "Due Date",
  "Estimated Time (min)",
  "Actual Time (min)",
  "Completion Percent",
  "Latest Comment",
  "Client Name",
  "Owner of Project",
  "Tags",
];

const TASK_TEMPLATE_ROWS = [
  {
    "Task Title": "Kickoff meeting",
    Description: "Align stakeholders and define the project scope.",
    Process: "Onboarding",
    "Task Type": "project_work",
    Priority: "high",
    Status: "pending",
    "Project Phase": "Onboarding",
    "Activity Type": "Start of the Project",
    "Assigned To": "Qamar Zaman",
    "Start Date": "2026-04-08",
    "Due Date": "2026-04-10",
    "Estimated Time (min)": 120,
    "Actual Time (min)": 0,
    "Completion Percent": 0,
    "Latest Comment": "Example task row",
    "Client Name": "Example Client",
    "Owner of Project": "Example Owner",
    Tags: "kickoff,planning",
  },
  {
    "Task Title": "Internal testing",
    Description: "Validate the work before handoff.",
    Process: "Delivery",
    "Task Type": "project_work",
    Priority: "medium",
    Status: "in_progress",
    "Project Phase": "Internal Testing",
    "Activity Type": "Testing",
    "Assigned To": "Zeeshan Ahmed",
    "Start Date": "2026-04-11",
    "Due Date": "2026-04-14",
    "Estimated Time (min)": 180,
    "Actual Time (min)": 60,
    "Completion Percent": 35,
    "Latest Comment": "Use this row as a pattern",
    "Client Name": "Example Client",
    "Owner of Project": "Example Owner",
    Tags: "testing,qa",
  },
];

const TASK_TYPE_OPTIONS = [
  "new_pe_work",
  "project_work",
  "manual_validation",
  "support",
  "maintenance",
  "testing",
  "debugging",
  "enhancement",
];

const PRIORITY_OPTIONS = ["high", "medium", "low"];
const STATUS_OPTIONS = ["pending", "in_progress", "completed"];
const PROJECT_PHASE_OPTIONS = [
  "Onboarding",
  "Environment Readiness",
  "Requirements Gathering",
  "Process Design",
  "RPA Analysis",
  "LLM Prework",
  "Design Session",
  "Project Plan",
  "IDW Training_RPA",
  "Internal Testing",
  "UAT",
  "Go Live",
  "Post Production",
];
const ACTIVITY_OPTIONS = [
  "Routine Execution",
  "IDW Training",
  "Testing",
  "R&D",
  "Improvement",
  "New Change Request",
  "Bugs Fix",
  "Internal Management",
  "On Boarding",
  "Parser",
  "SP",
  "Demo",
  "KT Session",
  "Completion of Project",
  "Start of the Project",
  "Dev Task",
  "LLM Parser Service",
  "LLM Parser Testing",
  "Prompt Generation",
  "Process Documentation",
  "Post Production",
  "V2 Tool Kit",
];

const buildListSheet = (title, values) => XLSX.utils.aoa_to_sheet([
  [title],
  ["Value"],
  ...values.map((value) => [value]),
]);

const buildInstructionSheet = () => XLSX.utils.aoa_to_sheet([
  ["HachiAi Project Task Template"],
  [""],
  ["1. Fill one row per task on the Tasks sheet."],
  ["2. Select the project inside the app before importing."],
  ["3. Keep Task Title filled in for every row."],
  ["4. Use YYYY-MM-DD for dates."],
  ["5. Assigned To should match a team member name or email."],
  ["6. Empty rows are ignored."],
  ["7. You can add as many tasks as needed."],
]);

/**
 * Trigger download of an array of objects as an Excel file.
 * @param {Array} data Array of objects to export
 * @param {string} filename Name of the file (without extension)
 */
export const exportToExcel = (data, filename) => {
  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Sheet1");
  
  // Let the library handle browser download
  XLSX.writeFile(workbook, `${filename}.xlsx`);
};

/**
 * Parse an Excel file and return its first sheet as an array of JSON objects.
 * @param {File} file The selected Excel file
 * @returns {Promise<Array>} A promise that resolves to an array of objects
 */
export const importFromExcel = (file) => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    
    reader.onload = (e) => {
      try {
        const arrayBuffer = e.target.result;
        const workbook = XLSX.read(arrayBuffer, { type: "array" });
        const preferredSheetName = workbook.SheetNames.find((name) => name.toLowerCase() === "tasks");
        const sheetName = preferredSheetName || workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const jsonData = XLSX.utils.sheet_to_json(worksheet, { defval: "" });
        resolve(jsonData);
      } catch (err) {
        reject(err);
      }
    };
    
    reader.onerror = (err) => reject(err);
    reader.readAsArrayBuffer(file);
  });
};

export const downloadProjectTaskTemplate = (filename = "hachiai-project-task-template") => {
  const workbook = XLSX.utils.book_new();
  const tasksSheet = XLSX.utils.json_to_sheet(TASK_TEMPLATE_ROWS, { header: TASK_TEMPLATE_COLUMNS });
  const instructionsSheet = buildInstructionSheet();
  const taskTypesSheet = buildListSheet("Task Types", TASK_TYPE_OPTIONS);
  const prioritiesSheet = buildListSheet("Priorities", PRIORITY_OPTIONS);
  const statusesSheet = buildListSheet("Statuses", STATUS_OPTIONS);
  const phasesSheet = buildListSheet("Project Phases", PROJECT_PHASE_OPTIONS);
  const activitiesSheet = buildListSheet("Activity Types", ACTIVITY_OPTIONS);

  XLSX.utils.book_append_sheet(workbook, tasksSheet, "Tasks");
  XLSX.utils.book_append_sheet(workbook, instructionsSheet, "Instructions");
  XLSX.utils.book_append_sheet(workbook, taskTypesSheet, "Task Types");
  XLSX.utils.book_append_sheet(workbook, prioritiesSheet, "Priorities");
  XLSX.utils.book_append_sheet(workbook, statusesSheet, "Statuses");
  XLSX.utils.book_append_sheet(workbook, phasesSheet, "Project Phases");
  XLSX.utils.book_append_sheet(workbook, activitiesSheet, "Activity Types");

  XLSX.writeFile(workbook, `${filename}.xlsx`);
};

const normalizeHeader = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "")
    .trim();

const getCellValue = (row, aliases) => {
  const normalizedAliases = aliases.map(normalizeHeader);
  const entry = Object.entries(row).find(([key]) => normalizedAliases.includes(normalizeHeader(key)));
  return entry ? entry[1] : "";
};

export const normalizeProjectTaskRow = (row) => {
  const tagsValue = getCellValue(row, ["Tags"]);
  const tags = Array.isArray(tagsValue)
    ? tagsValue.filter(Boolean).map((tag) => String(tag).trim()).filter(Boolean)
    : String(tagsValue || "")
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean);

  return {
    title: String(getCellValue(row, ["Task Title", "Title", "Task Name"]) || "").trim(),
    description: String(getCellValue(row, ["Description", "Task Description"]) || "").trim(),
    process: String(getCellValue(row, ["Process"]) || "").trim(),
    taskType: String(getCellValue(row, ["Task Type"]) || "").trim(),
    priority: String(getCellValue(row, ["Priority"]) || "").trim(),
    status: String(getCellValue(row, ["Status"]) || "").trim(),
    projectPhase: String(getCellValue(row, ["Project Phase", "Phase"]) || "").trim(),
    activityType: String(getCellValue(row, ["Activity Type", "Activity"]) || "").trim(),
    assignedTo: String(getCellValue(row, ["Assigned To", "Assignee", "Assigned User"]) || "").trim(),
    startDate: String(getCellValue(row, ["Start Date"]) || "").trim(),
    dueDate: String(getCellValue(row, ["Due Date", "Deadline"]) || "").trim(),
    estimatedTime: String(getCellValue(row, ["Estimated Time (min)", "Estimated Time"]) || "").trim(),
    actualTime: String(getCellValue(row, ["Actual Time (min)", "Actual Time"]) || "").trim(),
    completionPercent: String(getCellValue(row, ["Completion Percent", "Actual Complete (%)"]) || "").trim(),
    latestComment: String(getCellValue(row, ["Latest Comment", "Comment", "Notes"]) || "").trim(),
    clientName: String(getCellValue(row, ["Client Name"]) || "").trim(),
    ownerOfProject: String(getCellValue(row, ["Owner of Project", "Project Owner"]) || "").trim(),
    tags,
  };
};
