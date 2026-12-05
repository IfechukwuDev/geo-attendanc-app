const express = require("express");
const { signAttendance } = require("../controllers/attendanceController");
const { protect, requireRole } = require("../middleware/auth");

const router = express.Router();

// Only logged-in students can sign attendance
router.post("/sign", protect, requireRole("student"), signAttendance);

module.exports = router;