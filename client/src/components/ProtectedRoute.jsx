import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/useAuth.js';

// Redirects guide navigation. The API enforces access independently.
export default function ProtectedRoute({ permission }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <p className="p-8">Loading...</p>;
  if (!user) return <Navigate to="/login" replace />;

  if (user.mustChangePassword)
    return <Navigate to="/change-password" replace />;

  if (permission && !user.permissions?.includes(permission))
    return <Navigate to="/unauthorized" state={{ from: location }} replace />;

  return <Outlet />;
}

