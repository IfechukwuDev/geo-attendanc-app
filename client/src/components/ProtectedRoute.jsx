import { Navigate, useLocation } from "react-router-dom";
import { getUser } from "../auth";

export default function ProtectedRoute({ role, children }) {
  const user = getUser();
  const location = useLocation();

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }
  if (role && user.role !== role) {
    return <Navigate to="/" replace />;
  }
  return children;
}