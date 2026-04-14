const express = require("express");
const router = express.Router();
const {
  getProcesses,
  getProcess,
  createProcess,
  updateProcess,
  deleteProcess,
} = require("../controllers/processController");

const { protect } = require("../middleware/auth");

// All routes require authentication
router.use(protect);

// Routes
router.route("/").get(getProcesses).post(createProcess);
router.route("/:id").get(getProcess).put(updateProcess).delete(deleteProcess);

module.exports = router;