const express = require("express");
const { createCourse, getMyCourses } = require("../controllers/courseController");
const { protect, requireRole } = require("../middleware/auth");

const router = express.Router();

// Only logged-in lecturers can use these routes
router.use(protect, requireRole("lecturer"));

router.post("/", createCourse);
router.get("/", getMyCourses);

module.exports = router;