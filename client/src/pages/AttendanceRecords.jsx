import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import api from "../api";
import { getUser, logout } from "../auth";

const SETTINGS_KEY = "geoattend_dashboard_settings";

const formatDate = (value) =>
  new Date(value).toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" });
const formatTime = (value) =>
  new Date(value).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

export default function AttendanceRecords() {
  const navigate = useNavigate();
  const user = getUser();
  const [searchParams, setSearchParams] = useSearchParams();

  // The selected course and lecture live in the URL, so a refresh keeps them
  const courseFilter = searchParams.get("course") || "all";
  const sessionFilter = searchParams.get("session") || "all";

  const [refreshKey, setRefreshKey] = useState(0);
  const [sessions, setSessions] = useState([]);
  const [result, setResult] = useState({ key: null, records: [], error: "", at: null });

  const requestKey = `${courseFilter}|${sessionFilter}|${refreshKey}`;
  const loading = result.key !== requestKey;

  useEffect(() => {
    let ignore = false;

    Promise.all([
      api.get("/sessions"),
      api.get("/sessions/records", {
        params: {
          courseId: courseFilter !== "all" ? courseFilter : undefined,
          sessionId: sessionFilter !== "all" ? sessionFilter : undefined,
        },
      }),
    ])
      .then(([sessionsRes, recordsRes]) => {
        if (ignore) return;
        setSessions(sessionsRes.data);
        setResult({ key: requestKey, records: recordsRes.data, error: "", at: new Date() });
      })
      .catch((err) => {
        if (ignore) return;
        if (err.response?.status === 401) {
          logout();
          try {
            localStorage.removeItem(SETTINGS_KEY);
          } catch {
            // ignore
          }
          navigate("/login", { replace: true });
          return;
        }
        setResult({
          key: requestKey,
          records: [],
          error: err.response?.data?.message || "Could not load attendance records.",
          at: null,
        });
      });

    return () => {
      ignore = true;
    };
  }, [requestKey, courseFilter, sessionFilter, navigate]);

  const updateParams = (next) => {
    const params = new URLSearchParams(searchParams);
    Object.entries(next).forEach(([key, value]) => {
      if (!value || value === "all") params.delete(key);
      else params.set(key, value);
    });
    setSearchParams(params, { replace: true });
  };

  const handleCourseChange = (e) => updateParams({ course: e.target.value, session: "all" });
  const handleSessionChange = (e) => updateParams({ session: e.target.value });

  const handleLogout = () => {
    logout();
    try {
      localStorage.removeItem(SETTINGS_KEY);
    } catch {
      // ignore
    }
    navigate("/login", { replace: true });
  };

  // Courses that have at least one lecture
  const courseOptions = [];
  sessions.forEach((s) => {
    if (!courseOptions.some((c) => String(c.id) === String(s.course_id))) {
      courseOptions.push({ id: s.course_id, code: s.course_code, title: s.course_title });
    }
  });

  const visibleSessions = sessions.filter(
    (s) => courseFilter === "all" || String(s.course_id) === courseFilter
  );
  const selectedSession = sessions.find((s) => String(s.id) === sessionFilter);
  const records = result.records;
  const lectureCount = new Set(records.map((r) => r.session_id)).size;

  return (
    <div className="container wide">
      <div className="topbar">
        <h2>Attendance Record</h2>
        <div className="actions">
          <button
            className="small"
            onClick={() => setRefreshKey((k) => k + 1)}
            disabled={loading}
            aria-busy={loading}
          >
            {loading ? "Refreshing..." : "Refresh"}
          </button>
          <button className="small" onClick={() => navigate("/lecturer")}>
            Dashboard
          </button>
          <button className="small" onClick={handleLogout}>
            Log Out
          </button>
        </div>
      </div>
      <p style={{ marginBottom: 0 }}>Welcome, {user?.name}</p>
      <p className="muted" aria-live="polite">
        {loading
          ? "Loading records..."
          : result.at
          ? `Last updated ${formatTime(result.at)}`
          : ""}
      </p>

      <div className="card" style={{ marginTop: 16 }}>
        <h3>Filter</h3>
        <div className="filters">
          <div className="field">
            <label htmlFor="course-filter">Course</label>
            <select id="course-filter" value={courseFilter} onChange={handleCourseChange}>
              <option value="all">All courses</option>
              {courseOptions.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} - {c.title}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="session-filter">Lecture</label>
            <select id="session-filter" value={sessionFilter} onChange={handleSessionChange}>
              <option value="all">All lectures</option>
              {visibleSessions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.course_code} - {formatDate(s.created_at)}, {formatTime(s.created_at)} (
                  {s.attendee_count} signed in)
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <h3>
          {selectedSession
            ? `${selectedSession.course_code} - ${selectedSession.course_title}, ${formatDate(
                selectedSession.created_at
              )}`
            : "All lectures"}
        </h3>
        <div className="summary">
          <span>
            <strong>{records.length}</strong> {records.length === 1 ? "record" : "records"}
          </span>
          <span>
            <strong>{lectureCount}</strong> {lectureCount === 1 ? "lecture" : "lectures"}
          </span>
        </div>

        {result.error && <p className="error">{result.error}</p>}

        {!result.error && !loading && records.length === 0 && (
          <p>No attendance records found for this selection yet.</p>
        )}

        {records.length > 0 && (
          <div className="table-wrap">
            <table className="records">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Student</th>
                  <th>Matric No.</th>
                  <th>Lecture</th>
                  <th>Lecture date</th>
                  <th>Signed in</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {records.map((r, index) => (
                  <tr key={r.id}>
                    <td>{index + 1}</td>
                    <td>{r.name}</td>
                    <td>{r.id_number}</td>
                    <td>
                      {r.course_code} - {r.course_title}
                    </td>
                    <td>
                      {formatDate(r.session_date)}, {formatTime(r.session_date)}
                    </td>
                    <td>{formatTime(r.timestamp)}</td>
                    <td>
                      <span className={`badge ${r.status === "Late" ? "late" : ""}`}>
                        {r.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}