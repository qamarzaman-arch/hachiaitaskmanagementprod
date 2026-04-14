const express = require("express");
const router = express.Router();
const {
  getVendors,
  getVendor,
  createVendor,
  updateVendor,
  deleteVendor,
} = require("../controllers/vendorController");
const { protect, authorize } = require("../middleware/auth");

router.use(protect);
router.route("/").get(getVendors).post(authorize("manager", "lead"), createVendor);
router.route("/:id").get(getVendor).put(authorize("manager", "lead"), updateVendor).delete(authorize("manager", "lead"), deleteVendor);

module.exports = router;
