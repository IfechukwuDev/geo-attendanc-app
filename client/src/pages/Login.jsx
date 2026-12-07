import { useState } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import api from "../api";
import { saveAuth } from "../auth";

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    role: "student",
    idNumber: "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (e) =>
    setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const url = mode === "login" ? "/auth/login" : "/auth/register";
      const payload =
        mode === "login"
          ? { email: form.email, password: form.password }
          : form;
      const { data } = await api.post(url, payload);
      saveAuth(data.token, data.user);

      const from = location.state?.from;
      if (from) navigate(from, { replace: true });
      else navigate("/", { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || "Something went wrong. Try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container">
      <h1>GeoAttend</h1>
      <h3>{mode === "login" ? "Login" : "Create account"}</h3>

      <form onSubmit={handleSubmit} className="card">
        {mode === "register" && (
          <>
            <input name="name" placeholder="Full name" value={form.name} onChange={handleChange} required />
            <select name="role" value={form.role} onChange={handleChange}>
              <option value="student">Student</option>
              <option value="lecturer">Lecturer</option>
            </select>
            <input
              name="idNumber"
              placeholder={form.role === "student" ? "Matric number" : "Staff ID"}
              value={form.idNumber}
              onChange={handleChange}
              required
            />
          </>
        )}
        <input name="email" type="email" placeholder="Email" value={form.email} onChange={handleChange} required />
        <input name="password" type="password" placeholder="Password" value={form.password} onChange={handleChange} required />

        {error && <p className="error">{error}</p>}

                {mode === "login" && (
          <p className="switch" style={{ margin: 0 }}>
            <Link to="/forgot-password">Forgot password?</Link>
          </p>
        )}

        <button type="submit" disabled={loading}>
          {loading ? "Please wait..." : mode === "login" ? "Login" : "Register"}
        </button>
      </form>

      <p className="switch">
        {mode === "login" ? "No account yet?" : "Already have an account?"}{" "}
        <button className="link" onClick={() => setMode(mode === "login" ? "register" : "login")}>
          {mode === "login" ? "Register" : "Login"}
        </button>
      </p>
    </div>
  );
}