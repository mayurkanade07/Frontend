import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';

export default function Layout() {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand">Visitor Management</div>
        <nav className="nav" aria-label="Main navigation">
          <NavLink to="/visitors" end>Visitors</NavLink>
          {isAdmin && <NavLink to="/visitors/new">New Visitor</NavLink>}
          {isAdmin && <NavLink to="/admin/feature-flags">Feature Flags</NavLink>}
        </nav>
        <div className="user-box">
          <span className="user-name">{user.username}</span>
          <span className={`badge badge-role-${user.role.toLowerCase()}`}>{user.role}</span>
          <button type="button" className="btn btn-secondary btn-small" onClick={handleLogout}>Logout</button>
        </div>
      </header>
      <main className="app-main">
        <Outlet />
      </main>
    </div>
  );
}
