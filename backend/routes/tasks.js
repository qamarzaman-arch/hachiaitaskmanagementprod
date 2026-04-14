const express = require("express");
const router = express.Router();
const {
  getTasks, getTasksByProject, getTask, createTask, updateTask, deleteTask,
  startTimer, stopTimer, reorderTasks,
} = require("../controllers/taskController");
const { protect, authorize } = require("../middleware/auth");

router.use(protect);
router.put("/reorder", authorize("manager", "lead"), reorderTasks);
router.get("/project/:projectId", getTasksByProject);
router.route("/").get(getTasks).post(createTask);
router.route("/:id").get(getTask).put(updateTask).delete(authorize("manager", "lead"), deleteTask);
router.post("/:id/timer/start", startTimer);
router.post("/:id/timer/stop", stopTimer);

module.exports = router;
