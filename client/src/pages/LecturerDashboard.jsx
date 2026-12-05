import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api";
import { getUser, logout } from "../auth";

export default function LecturerDashboard() {
  const navigate = useNavigate();
  const user = getUser();

  const [courses, setCourses] = useState([]);
  const [courseId, setCourseId] = useState("");
  const [radius, setRadius] = useState(15);
  const [duration, setDuration] = useState(10);
  const [session, setSession] = useState(null);
  const [records, setRecords] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const [newCode, setNewCode] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [courseMsg, setCourseMsg] = useState("");
  const [courseError, setCourseError] = useState("");
  const [refresh, setRefresh] = useState(0);

  const sessionId = session?.id;

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  // Load the lecturer's courses
  useEffect(() => {
    let ignore = false;
    const fetchCourses = async () => {
      try {
        const { data } = await api.get("/courses");
        if (ignore) return;
        setCourses(data);
        setCourseId((current) => current || (data.length > 0 ? data[0].id : ""));
      } catch (err) {
        if (err.response?.status === 401) {
          logout();
          navigate("/login", { replace: true });
        }
      }
    };
    fetchCourses();
    return () => {
      ignore = true;
    };
  }, [refresh, navigate]);

  // Live sign-in list: check for new sign-ins every 5 seconds
  useEffect(() => {
    if (!sessionId) return;
    let ignore = false;

    const fetchRecords = async () => {
      try {
        const { data } = await api.get(`/sessions/${sessionId}/records`);
        if (!ignore) setRecords(data.records);
      } catch {
        // ignore temporary errors, we will try again in 5 seconds
      }
    };

    fetchRecords();
    const timer = setInterval(fetchRecords, 5000);
    return () => {
      ignore = true;
      clearInterval(timer);
    };
  }, [sessionId]);

  const handleAddCourse = async (e) => {
    e.preventDefault();
    setCourseError("");
    setCourseMsg("");
    try {
      await api.post("/courses", { courseCode: newCode, courseTitle: newTitle });
      setNewCode("");
      setNewTitle("");
      setCourseMsg("Course added");
      setRefresh((r) => r + 1);
    } catch (err) {
      setCourseError(err.response?.data?.message || "Could not add course");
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
          setRecords([]);
          setSession({ ...data, accuracy: Math.round(position.coords.accuracy) });
        } catch (err) {
          setError(err.response?.data?.message || "Could not start the session.");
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
        <button className="small" onClick={handleLogout}>Logout</button>
      </div>
      <p>Welcome, {user?.name}</p>

      <form className="card" onSubmit={handleAddCourse}>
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
            <p><strong>Session started</strong></p>
            <p>Share this link with your students:</p>
            <p style={{ wordBreak: "break-all" }}>{link}</p>
            <button className="small" onClick={handleCopy}>
              {copied ? "Copied!" : "Copy link"}
            </button>
            <p>Radius: {session.radius_allowed} m</p>
            <p>Expires: {new Date(session.expires_at).toLocaleTimeString()}</p>
            <p>Your location accuracy: about {session.accuracy} m</p>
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