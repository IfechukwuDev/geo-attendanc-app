const express = require("express");
const {
  createSession,
  getSessionRecords,
  getMySessions,
  getActiveSession,
  getAllRecords,
} = require("../controllers/sessionController");
const { protect, requireRole } = require("../middleware/auth");

const router = express.Router();

// Only logged-in lecturers can use these routes
router.use(protect, requireRole("lecturer"));

router.get("/", getMySessions);
router.get("/active", getActiveSession);
router.get("/records", getAllRecords);
router.get("/:id/records", getSessionRecords);
router.post("/", createSession);

module.exports = router;