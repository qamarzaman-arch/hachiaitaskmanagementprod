require("dotenv").config();
const express = require("express");
const cors = require("cors");
const morgan = require("morgan");
const { errorHandler } = require("./middleware/errorHandler");

const app = express();

const allowedOrigins = (process.env.CLIENT_URL || "")
  .split(",")
  .map((value) => value.trim())
  .filter(Boolean);

app.use(cors({
  origin(origin, callback) {
    if (!origin || !allowedOrigins.length || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error("Not allowed by CORS"));
  },
  credentials: true
}));
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));
if (process.env.NODE_ENV === "development") app.use(morgan("dev"));

app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message: "HachiAi Management Tool API is running",
    timestamp: new Date(),
  });
});

app.use("/api/auth", require("./routes/auth"));
app.use("/api/users", require("./routes/users"));
app.use("/api/projects", require("./routes/projects"));
app.use("/api/processes", require("./routes/processes"));
app.use("/api/tasks", require("./routes/tasks"));
app.use("/api/support-logs", require("./routes/supportLogs"));
app.use("/api/audit-logs", require("./routes/auditLogs"));
app.use("/api/vendors", require("./routes/vendors"));
app.use("/api/dashboard", require("./routes/dashboard"));
app.use("/api/workload-dashboard", require("./routes/workloadDashboard"));
app.use("/api/workloads", require("./routes/workloads"));
app.use("/api/chat", require("./routes/chat"));

app.use((req, res, next) => {
  if (req.originalUrl.startsWith("/api")) {
    res.status(404).json({ success: false, message: `Route ${req.originalUrl} not found` });
    return;
  }
  res.status(404).json({ success: false, message: "Frontend is served from a separate container in this deployment." });
});

app.use(errorHandler);

const PORT = Number(process.env.PORT) || 5000;

const server = app.listen(PORT, () => {
  console.log(`\nServer running on port ${PORT} [${process.env.NODE_ENV || "development"}]`);
  console.log(`API: http://localhost:${PORT}/api/health\n`);
});

server.on("error", (err) => {
  if (err.code === "EADDRINUSE") {
    console.error(`\nPort ${PORT} is already in use.`);
    console.error("Stop the process using this port and restart the backend so the frontend talks to the correct API.");
    process.exit(1);
  }
  throw err;
});

const gracefulShutdown = () => {
  console.log("\nShutting down server gracefully...");
  server.close(() => {
    console.log("Server stopped.");
    process.exit(0);
  });
};

process.on("SIGINT", gracefulShutdown);
process.on("SIGTERM", gracefulShutdown);
process.on("SIGUSR2", () => {
  gracefulShutdown();
  process.kill(process.pid, "SIGUSR2");
});

module.exports = app;
