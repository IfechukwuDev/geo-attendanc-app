import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api";
import { getUser, logout } from "../auth";

const SETTINGS_KEY = "geoattend_dashboard_settings";

function readSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

const formatTime = (value) =>
  new Date(value).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

export default function LecturerDashboard() {
  const navigate = useNavigate();
  const user = getUser();

  const [courses, setCourses] = useState([]);
  const [courseId, setCourseId] = useState(() => readSettings().courseId || "");
  const [radius, setRadius] = useState(() => readSettings().radius ?? 15);
  const [duration, setDuration] = useState(() => readSettings().duration ?? 10);
  const [session, setSession] = useState(null);
  const [records, setRecords] = useState([]);
  const [error, setError] = useState("");
  const [pageError, setPageError] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [now, setNow] = useState(() => Date.now());

  const [newCode, setNewCode] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [courseMsg, setCourseMsg] = useState("");
  const [courseError, setCourseError] = useState("");

  const sessionId = session?.id;
  const expired = session ? new Date(session.expires_at).getTime() <= now : false;

  const clearLocalState = () => {
    try {
      localStorage.removeItem(SETTINGS_KEY);
    } catch {
      // ignore
    }
  };

  const handleLogout = () => {
    logout();
    clearLocalState();
    navigate("/login", { replace: true });
  };

  const handleAuthError = useCallback(
    (err) => {
      if (err.response?.status === 401) {
        logout();
        try {
          localStorage.removeItem(SETTINGS_KEY);
        } catch {
          // ignore
        }
        navigate("/login", { replace: true });
        return true;
      }
      return false;
    },
    [navigate]
  );

  // Fetch courses and the lecturer's current open session from the backend
  const loadData = useCallback(async () => {
    const [coursesRes, activeRes] = await Promise.all([
      api.get("/courses"),
      api.get("/sessions/active"),
    ]);
    return { courses: coursesRes.data, session: activeRes.data.session };
  }, []);

  const applyData = useCallback((data) => {
    setCourses(data.courses);
    setCourseId((current) => {
      const stillExists = data.courses.some((c) => String(c.id) === String(current));
      if (stillExists) return current;
      return data.courses.length > 0 ? data.courses[0].id : "";
    });
    setSession(data.session);
    if (!data.session) setRecords([]);
    setLastUpdated(new Date());
  }, []);

  // Restore everything on first load and after every page refresh
  useEffect(() => {
    let ignore = false;
    loadData()
      .then((data) => {
        if (!ignore) applyData(data);
      })
      .catch((err) => {
        if (!ignore) handleAuthError(err);
      });
    return () => {
      ignore = true;
    };
  }, [loadData, applyData, handleAuthError]);

  // Remember the form settings across refreshes
  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify({ courseId, radius, duration }));
    } catch {
      // ignore
    }
  }, [courseId, radius, duration]);

  // Keep the clock moving so the session shows as ended when time runs out
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);

  // Live sign-in list: check for new sign-ins every 5 seconds while the session is open
  useEffect(() => {
    if (!sessionId) return;
    let ignore = false;

    const fetchRecords = async () => {
      try {
        const { data } = await api.get(`/sessions/${sessionId}/records`);
        if (!ignore) setRecords(data.records);
      } catch {
        // try again on the next tick
      }
    };

    fetchRecords();
    const timer = expired ? null : setInterval(fetchRecords, 5000);
    return () => {
      ignore = true;
      if (timer) clearInterval(timer);
    };
  }, [sessionId, expired]);

  const handleRefresh = async () => {
    setRefreshing(true);
    setPageError("");
    try {
      const data = await loadData();
      applyData(data);
      if (data.session) {
        const res = await api.get(`/sessions/${data.session.id}/records`);
        setRecords(res.data.records);
      }
      setNow(Date.now());
    } catch (err) {
      if (!handleAuthError(err)) {
        setPageError("Could not refresh. Check your connection and try again.");
      }
    } finally {
      setRefreshing(false);
    }
  };

  const goToRecords = () => {
    navigate(session ? `/lecturer/records?session=${session.id}` : "/lecturer/records");
  };

  const handleAddCourse = async (e) => {
    e.preventDefault();
    setCourseError("");
    setCourseMsg("");
    try {
      await api.post("/courses", { courseCode: newCode, courseTitle: newTitle });
      setNewCode("");
      setNewTitle("");
      setCourseMsg("Course added");
      const data = await loadData();
      applyData(data);
    } catch (err) {
      if (!handleAuthError(err)) {
        setCourseError(err.response?.data?.message || "Could not add course");
      }
    }
  };

  const handleStart = () => {
    setError("");
    setCopied(false);
    if (!courseId) {
      setError("Add a course first, then select it.");
      return;
    }
    if (!navigator.geolocation) {
      setError("Your browser does not support geolocation.");
      return;
    }
    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const { data } = await api.post("/sessions", {
            courseId,
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            radius,
            durationMinutes: duration,
          });
          const course = courses.find((c) => String(c.id) === String(courseId));
          setRecords([]);
          setNow(Date.now());
          setSession({
            ...data,
            course_code: course?.course_code,
            course_title: course?.course_title,
            accuracy: Math.round(position.coords.accuracy),
          });
        } catch (err) {
          if (!handleAuthError(err)) {
            setError(err.response?.data?.message || "Could not start the session.");
          }
        } finally {
          setLoading(false);
        }
      },
      (err) => {
        setError(
          err.code === 1
            ? "Location permission denied. Please allow location access."
            : "Could not get your location. Try again."
        );
        setLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const link = session ? `${window.location.origin}/sign-in/${session.token}` : "";

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="container">
      <div className="topbar">
        <h2>Lecturer Dashboard</h2>
        <div className="actions">
          <button
            className="small"
            onClick={handleRefresh}
            disabled={refreshing}
            aria-busy={refreshing}
          >
            {refreshing ? "Refreshing..." : "Refresh"}
          </button>
          <button className="small" onClick={goToRecords}>
            Attendance Record
          </button>
          <button className="small" onClick={handleLogout}>
            Log Out
          </button>
        </div>
      </div>
      <p style={{ marginBottom: 0 }}>Welcome, {user?.name}</p>
      <p className="muted" aria-live="polite">
        {refreshing
          ? "Refreshing..."
          : lastUpdated
          ? `Last updated ${formatTime(lastUpdated)}`
          : "Loading..."}
      </p>
      {pageError && <p className="error">{pageError}</p>}

      <form className="card" style={{ marginTop: 16 }} onSubmit={handleAddCourse}>
        <h3>Add a Course</h3>
        <input
          placeholder="Course code (e.g. CSC 301)"
          value={newCode}
          onChange={(e) => setNewCode(e.target.value)}
          required
        />
        <input
          placeholder="Course title (e.g. Web Development)"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          required
        />
        {courseError && <p className="error">{courseError}</p>}
        {courseMsg && <p className="success">{courseMsg}</p>}
        <button type="submit">Add Course</button>
      </form>

      <div className="card" style={{ marginTop: 16 }}>
        <h3>Start Attendance Session</h3>

        <label>Course</label>
        <select value={courseId} onChange={(e) => setCourseId(e.target.value)}>
          {courses.length === 0 && <option value="">No courses yet</option>}
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.course_code} - {c.course_title}
            </option>
          ))}
        </select>

        <label>Allowed radius (metres)</label>
        <input type="number" min="5" value={radius} onChange={(e) => setRadius(e.target.value)} />

        <label>Session duration (minutes)</label>
        <input type="number" min="1" value={duration} onChange={(e) => setDuration(e.target.value)} />

        {error && <p className="error">{error}</p>}

        <button onClick={handleStart} disabled={loading}>
          {loading ? "Starting session..." : "Start Session"}
        </button>

        {session && (
          <div className="info">
            <p>
              <strong>
                {session.course_code
                  ? `${session.course_code} - ${session.course_title}`
                  : "Session"}
              </strong>{" "}
              <span className={`badge ${expired ? "ended" : ""}`}>
                {expired ? "Ended" : "Active"}
              </span>
            </p>
            <p>Share this link with your students:</p>
            <p style={{ wordBreak: "break-all" }}>{link}</p>
            <button className="small" onClick={handleCopy}>
              {copied ? "Copied!" : "Copy link"}
            </button>
            <p>Radius: {session.radius_allowed} m</p>
            <p>Expires: {formatTime(session.expires_at)}</p>
            {session.accuracy !== undefined && (
              <p>Your location accuracy: about {session.accuracy} m</p>
            )}
          </div>
        )}
      </div>

      {session && (
        <div className="card" style={{ marginTop: 16 }}>
          <h3>Students signed in ({records.length})</h3>
          {records.length === 0 ? (
            <p>No one has signed in yet. This list updates automatically.</p>
          ) : (
            <table className="records">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Matric No.</th>
                  <th>Time</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {records.map((r) => (
                  <tr key={r.id}>
                    <td>{r.name}</td>
                    <td>{r.id_number}</td>
                    <td>{new Date(r.timestamp).toLocaleTimeString()}</td>
                    <td>{r.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}