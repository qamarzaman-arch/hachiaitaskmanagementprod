const express = require("express");
const router = express.Router();
const {
  getWorkloads,
  createWorkload,
  updateWorkload,
  deleteWorkload,
} = require("../controllers/workloadController");
const { protect, authorize } = require("../middleware/auth");

router.use(protect);
router.route("/").get(getWorkloads).post(authorize("manager", "lead"), createWorkload);
router.route("/:id").put(authorize("manager", "lead"), updateWorkload).delete(authorize("manager", "lead"), deleteWorkload);

module.exports = router;
