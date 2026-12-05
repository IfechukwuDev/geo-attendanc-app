const pool = require("../config/db");

// Lecturer adds a course
exports.createCourse = async (req, res) => {
  try {
    const { courseCode, courseTitle } = req.body;

    if (!courseCode || !courseTitle) {
      return res.status(400).json({ message: "Course code and title are required" });
    }

    const code = courseCode.trim().toUpperCase();

    const exists = await pool.query(
      "SELECT id FROM courses WHERE course_code = $1",
      [code]
    );
    if (exists.rows.length > 0) {
      return res.status(409).json({ message: "A course with this code already exists" });
    }

    const result = await pool.query(
      `INSERT INTO courses (course_code, course_title, lecturer_id)
       VALUES ($1, $2, $3)
       RETURNING id, course_code, course_title`,
      [code, courseTitle.trim(), req.user.id]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error. Please try again." });
  }
};

// Lecturer sees only their own courses
exports.getMyCourses = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, course_code, course_title
       FROM courses
       WHERE lecturer_id = $1
       ORDER BY course_code`,
      [req.user.id]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error. Please try again." });
  }
};