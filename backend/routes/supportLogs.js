const express = require("express");
const router = express.Router();
const {
  getSupportLogs, getSupportLog, createSupportLog, updateSupportLog, deleteSupportLog,
} = require("../controllers/supportLogController");
const { protect, authorize } = require("../middleware/auth");

router.use(protect);
router.route("/").get(getSupportLogs).post(createSupportLog);
router.route("/:id").get(getSupportLog).put(updateSupportLog).delete(authorize("manager", "lead"), deleteSupportLog);

module.exports = router;
