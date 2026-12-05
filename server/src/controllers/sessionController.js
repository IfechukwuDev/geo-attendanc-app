const crypto = require("crypto");
const pool = require("../config/db");

// Lecturer starts an attendance session
exports.createSession = async (req, res) => {
  try {
    const { courseId, latitude, longitude, radius, durationMinutes } = req.body;

    if (!courseId || latitude === undefined || longitude === undefined) {
      return res.status(400).json({ message: "Course and location are required" });
    }

    const radiusMetres = Number(radius) || 15;
    const minutes = Number(durationMinutes) || 10;

    // Make sure the course belongs to this lecturer
    const course = await pool.query(
      "SELECT id FROM courses WHERE id = $1 AND lecturer_id = $2",
      [courseId, req.user.id]
    );
    if (course.rows.length === 0) {
      return res.status(404).json({ message: "Course not found" });
    }

    // Close any older active sessions for this lecturer
    await pool.query(
      "UPDATE attendance_sessions SET is_active = false WHERE lecturer_id = $1 AND is_active = true",
      [req.user.id]
    );

    const token = crypto.randomBytes(16).toString("hex");
    const expiresAt = new Date(Date.now() + minutes * 60 * 1000);

    const result = await pool.query(
      `INSERT INTO attendance_sessions
         (course_id, lecturer_id, token, latitude, longitude, radius_allowed, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, token, latitude, longitude, radius_allowed, created_at, expires_at`,
      [courseId, req.user.id, token, latitude, longitude, radiusMetres, expiresAt]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error. Please try again." });
  }
};

// Lecturer views who has signed in to a session
exports.getSessionRecords = async (req, res) => {
  try {
    const { id } = req.params;

    // Make sure the session belongs to this lecturer
    const session = await pool.query(
      `SELECT id, expires_at, is_active
       FROM attendance_sessions
       WHERE id = $1 AND lecturer_id = $2`,
      [id, req.user.id]
    );
    if (session.rows.length === 0) {
      return res.status(404).json({ message: "Session not found" });
    }

    const records = await pool.query(
      `SELECT r.id, r.timestamp, r.status, r.distance_metres, u.name, u.id_number
       FROM attendance_records r
       JOIN users u ON u.id = r.student_id
       WHERE r.session_id = $1
       ORDER BY r.timestamp DESC`,
      [id]
    );

    res.json({ session: session.rows[0], records: records.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error. Please try again." });
  }
};