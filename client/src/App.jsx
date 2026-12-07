import { Routes, Route, Navigate } from "react-router-dom";
import Login from "./pages/Login";
import ForgotPassword from "./pages/ForgotPassword";
import LecturerDashboard from "./pages/LecturerDashboard";
import AttendanceRecords from "./pages/AttendanceRecords";
import StudentSignIn from "./pages/StudentSignIn";
import StudentHome from "./pages/StudentHome";
import ProtectedRoute from "./components/ProtectedRoute";
import { getUser } from "./auth";

function Home() {
  const user = getUser();
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === "lecturer") return <Navigate to="/lecturer" replace />;
  return <StudentHome />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route
        path="/lecturer"
        element={
          <ProtectedRoute role="lecturer">
            <LecturerDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/lecturer/records"
        element={
          <ProtectedRoute role="lecturer">
            <AttendanceRecords />
          </ProtectedRoute>
        }
      />
      <Route
        path="/sign-in/:token"
        element={
          <ProtectedRoute role="student">
            <StudentSignIn />
          </ProtectedRoute>
        }
      />
    </Routes>
  );
}