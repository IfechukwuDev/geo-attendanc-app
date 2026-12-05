const pool = require("../config/db");
const { getDistanceInMetres } = require("../utils/haversine");

// Student signs attendance
exports.signAttendance = async (req, res) => {
  try {
    const { token, latitude, longitude } = req.body;

    if (!token || latitude === undefined || longitude === undefined) {
      return res.status(400).json({ message: "Session code and your location are required" });
    }

    // 1. Find the session
    const sessionResult = await pool.query(
      `SELECT s.*, c.course_code, c.course_title
       FROM attendance_sessions s
       JOIN courses c ON c.id = s.course_id
       WHERE s.token = $1`,
      [token]
    );
    const session = sessionResult.rows[0];

    if (!session) {
      return res.status(404).json({ message: "Invalid attendance link" });
    }

    // 2. Check it is still open
    const now = new Date();
    if (!session.is_active || new Date(session.expires_at) < now) {
      return res.status(410).json({ message: "This attendance session has ended" });
    }

    // 3. Check the student has not already signed
    const already = await pool.query(
      "SELECT id FROM attendance_records WHERE session_id = $1 AND student_id = $2",
      [session.id, req.user.id]
    );
    if (already.rows.length > 0) {
      return res.status(409).json({ message: "You have already signed attendance for this session" });
    }

    // 4. Geo-fencing: how far is the student from the lecturer?
    const distance = getDistanceInMetres(
      Number(session.latitude),
      Number(session.longitude),
      Number(latitude),
      Number(longitude)
    );

    if (distance > session.radius_allowed) {
      return res.status(403).json({
        message: "You are too far from the lecture venue",
        distance: Math.round(distance),
        allowed: session.radius_allowed,
      });
    }

    // 5. Present or Late: signing after half of the session time counts as Late
    const total = new Date(session.expires_at) - new Date(session.created_at);
    const elapsed = now - new Date(session.created_at);
    const status = elapsed > total / 2 ? "Late" : "Present";

    // 6. Save the record
    await pool.query(
      `INSERT INTO attendance_records
         (session_id, student_id, status, student_latitude, student_longitude, distance_metres)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [session.id, req.user.id, status, latitude, longitude, distance]
    );

    res.status(201).json({
      message: "Attendance recorded",
      status,
      course: `${session.course_code} - ${session.course_title}`,
      distance: Math.round(distance),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error. Please try again." });
  }
};