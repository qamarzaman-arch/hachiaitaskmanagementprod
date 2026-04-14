const express = require("express");
const router = express.Router();
const { getUsers, getUser, updateUser, deleteUser, getPEs } = require("../controllers/userController");
const { protect, authorize } = require("../middleware/auth");

router.use(protect);

router.get("/pes", getPEs); // accessible to all logged-in users
router.get("/", authorize("manager", "lead"), getUsers);
router.get("/:id", authorize("manager", "lead"), getUser);
router.put("/:id", updateUser);
router.delete("/:id", authorize("manager", "lead"), deleteUser);

module.exports = router;
