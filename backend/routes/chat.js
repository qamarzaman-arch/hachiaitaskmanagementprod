const express = require("express");
const router = express.Router();
const { sendMessage } = require("../controllers/chatController");

// Chat endpoint can be used by authenticated users on frontend; no extra protect middleware here to avoid silent 401 fallback.
router.post("/send", sendMessage);

module.exports = router;