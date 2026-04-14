const express = require("express");
const router = express.Router();
const { getAuditLogs, undoAuditLog } = require("../controllers/auditLogController");
const { protect, authorize } = require("../middleware/auth");

router.use(protect);
router.get("/", getAuditLogs);
router.post("/:id/undo", authorize("manager", "lead"), undoAuditLog);

module.exports = router;
