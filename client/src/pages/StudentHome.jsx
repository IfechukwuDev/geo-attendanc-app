import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { getUser, logout } from "../auth";

export default function StudentHome() {
  const navigate = useNavigate();
  const user = getUser();

  const [value, setValue] = useState("");
  const [error, setError] = useState("");

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  const handleGo = (e) => {
    e.preventDefault();
    setError("");

    // Works with the full link or just the code at the end of it
    const cleaned = value.trim().replace(/\/+$/, "");
    const code = cleaned.split("/").pop();

    if (!code) {
      setError("Paste the attendance link or code first.");
      return;
    }
    navigate(`/sign-in/${code}`);
  };

  return (
    <div className="container">
      <div className="topbar">
        <h2>Welcome, {user?.name}</h2>
        <button className="small" onClick={handleLogout}>Logout</button>
      </div>

      <form className="card" onSubmit={handleGo}>
        <h3>Sign attendance</h3>
        <p>Paste the attendance link your lecturer shared.</p>
        <input
          placeholder="Paste link or code here"
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
        {error && <p className="error">{error}</p>}
        <button type="submit">Continue</button>
      </form>
    </div>
  );
}