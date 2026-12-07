import { useState } from "react";
import { Link } from "react-router-dom";
import api from "../api";

export default function ForgotPassword() {
  const [form, setForm] = useState({
    idNumber: "",
    email: "",
    newPassword: "",
    confirm: "",
  });
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (e) =>
    setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (form.newPassword !== form.confirm) {
      setError("The two passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const { data } = await api.post("/auth/reset-password", {
        idNumber: form.idNumber,
        email: form.email,
        newPassword: form.newPassword,
      });
      setSuccess(data.message);
      setForm({ idNumber: "", email: "", newPassword: "", confirm: "" });
    } catch (err) {
      setError(err.response?.data?.message || "Something went wrong. Try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container">
      <h1>GeoAttend</h1>
      <h3>Reset password</h3>

      <form onSubmit={handleSubmit} className="card">
        <input
          name="idNumber"
          placeholder="Matric number or staff ID"
          value={form.idNumber}
          onChange={handleChange}
          required
        />
        <input
          name="email"
          type="email"
          placeholder="Email you registered with"
          value={form.email}
          onChange={handleChange}
          required
        />
        <input
          name="newPassword"
          type="password"
          placeholder="New password"
          value={form.newPassword}
          onChange={handleChange}
          required
        />
        <input
          name="confirm"
          type="password"
          placeholder="Confirm new password"
          value={form.confirm}
          onChange={handleChange}
          required
        />

        {error && <p className="error">{error}</p>}
        {success && <p className="success">{success}</p>}

        <button type="submit" disabled={loading}>
          {loading ? "Please wait..." : "Reset Password"}
        </button>
      </form>

      <p className="switch">
        <Link to="/login">Back to login</Link>
      </p>
    </div>
  );
}