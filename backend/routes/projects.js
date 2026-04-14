const express = require("express");
const router = express.Router();
const {
  getProjects, getProject, createProject, updateProject, deleteProject, getProjectStats,
} = require("../controllers/projectController");
const { protect, authorize } = require("../middleware/auth");

router.use(protect);
router.route("/").get(getProjects).post(authorize("manager", "lead"), createProject);
router.route("/:id").get(getProject).put(authorize("manager", "lead"), updateProject).delete(authorize("manager", "lead"), deleteProject);
router.get("/:id/stats", getProjectStats);

module.exports = router;
