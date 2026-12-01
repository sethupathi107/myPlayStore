import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Shell } from "./Shell";

export function RequireAuth() {
  const location = useLocation();
  return useAuth().user ? <Outlet /> : <Navigate to="/login" state={{ from: location }} replace />;
}

export const RequireAdmin = () => (useAuth().isAdmin ? <Outlet /> : <Navigate to="/" replace />);

export const MaybeShell = () => (useAuth().user ? <Shell /> : <Outlet />);
