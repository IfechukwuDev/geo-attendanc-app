import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api from "../api";
import { getUser, logout } from "../auth";

export default function StudentSignIn() {
  const { token } = useParams();
  const navigate = useNavigate();
  const user = getUser();

  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  const handleSignIn = () => {
    setError("");
    setResult(null);

    if (!navigator.geolocation) {
      setError("Your browser does not support geolocation.");
      return;
    }

    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const { data } = await api.post("/attendance/sign", {
            token,
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          });
          setResult(data);
        } catch (err) {
          const data = err.response?.data;
          if (data?.distance !== undefined) {
            setError(
              `${data.message}. You are about ${data.distance} m away, and the allowed distance is ${data.allowed} m.`
            );
          } else {
            setError(data?.message || "Could not sign attendance. Try again.");
          }
        } finally {
          setLoading(false);
        }
      },
      (err) => {
        setError(
          err.code === 1
            ? "Location permission denied. Please allow location access to sign in."
            : "Could not get your location. Try again."
        );
        setLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  return (
    <div className="container">
      <div className="topbar">
        <h2>Attendance Sign-in</h2>
        <button className="small" onClick={handleLogout}>Logout</button>
      </div>
      <p>Welcome, {user?.name}</p>

      <div className="card">
        <p>You must be at the lecture venue to sign in. Your location will be checked.</p>

        {error && <p className="error">{error}</p>}

        {result ? (
          <div className="info">
            <p><strong>{result.message}</strong></p>
            <p>Course: {result.course}</p>
            <p>Status: {result.status}</p>
            <p>Distance from lecturer: about {result.distance} m</p>
          </div>
        ) : (
          <button onClick={handleSignIn} disabled={loading}>
            {loading ? "Checking your location..." : "Sign Attendance"}
          </button>
        )}
      </div>
    </div>
  );
}