const express = require("express");
const { createSession, getSessionRecords } = require("../controllers/sessionController");
const { protect, requireRole } = require("../middleware/auth");

const router = express.Router();

// Only logged-in lecturers can use these routes
router.use(protect, requireRole("lecturer"));

router.post("/", createSession);
router.get("/:id/records", getSessionRecords);

module.exports = router;