const express = require("express");
const router = express.Router();
const { getWorkloadDashboard } = require("../controllers/workloadController");
const { protect } = require("../middleware/auth");

router.get("/", protect, getWorkloadDashboard);

module.exports = router;
