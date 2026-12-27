import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { hasRole, useAuth } from '../hooks/useAuth.js';
import NotAuthorizedPage from '../pages/NotAuthorizedPage.jsx';

// Redirects anonymous users to /login; shows "not authorized" when the role is not allowed.
export default function ProtectedRoute({ roles, children }) {
  const { user } = useAuth();
  const location = useLocation();

  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (!hasRole(user, roles)) return <NotAuthorizedPage />;
  return children || <Outlet />;
}
