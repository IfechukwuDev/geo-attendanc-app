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

// Lecturer's current open session (used to restore the dashboard after a refresh)
exports.getActiveSession = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT s.id, s.token, s.latitude, s.longitude, s.radius_allowed,
              s.created_at, s.expires_at, c.course_code, c.course_title
       FROM attendance_sessions s
       JOIN courses c ON c.id = s.course_id
       WHERE s.lecturer_id = $1 AND s.is_active = true AND s.expires_at > NOW()
       ORDER BY s.created_at DESC
       LIMIT 1`,
      [req.user.id]
    );
    res.json({ session: result.rows[0] || null });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error. Please try again." });
  }
};

// All of the lecturer's sessions (lectures) with how many students signed in
exports.getMySessions = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT s.id, s.created_at, s.expires_at, s.is_active, s.radius_allowed,
              c.id AS course_id, c.course_code, c.course_title,
              COUNT(r.id)::int AS attendee_count
       FROM attendance_sessions s
       JOIN courses c ON c.id = s.course_id
       LEFT JOIN attendance_records r ON r.session_id = s.id
       WHERE s.lecturer_id = $1
       GROUP BY s.id, c.id
       ORDER BY s.created_at DESC
       LIMIT 200`,
      [req.user.id]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error. Please try again." });
  }
};

// Attendance records across lectures, optionally filtered by session and/or course
exports.getAllRecords = async (req, res) => {
  try {
    const { sessionId, courseId } = req.query;
    const params = [req.user.id];
    let where = "s.lecturer_id = $1";

    if (sessionId && Number.isInteger(Number(sessionId))) {
      params.push(Number(sessionId));
      where += ` AND s.id = $${params.length}`;
    }
    if (courseId && Number.isInteger(Number(courseId))) {
      params.push(Number(courseId));
      where += ` AND c.id = $${params.length}`;
    }

    const result = await pool.query(
      `SELECT r.id, r.timestamp, r.status, r.distance_metres,
              u.name, u.id_number,
              s.id AS session_id, s.created_at AS session_date,
              c.id AS course_id, c.course_code, c.course_title
       FROM attendance_records r
       JOIN attendance_sessions s ON s.id = r.session_id
       JOIN courses c ON c.id = s.course_id
       JOIN users u ON u.id = r.student_id
       WHERE ${where}
       ORDER BY r.timestamp DESC
       LIMIT 2000`,
      params
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error. Please try again." });
  }
};

// Lecturer views who has signed in to one session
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