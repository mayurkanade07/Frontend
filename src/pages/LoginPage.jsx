import { useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import Alert from '../components/Alert.jsx';
import { useAuth } from '../hooks/useAuth.js';

export const INVALID_CREDENTIALS_MESSAGE =
  'Invalid username or password. Please verify your credentials and try again.';

export default function LoginPage() {
  const { login, isAuthenticated, notice, clearNotice } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const inFlight = useRef(false);

  const redirectTo = location.state?.from || '/visitors';

  if (isAuthenticated) return <Navigate to={redirectTo} replace />;

  async function handleSubmit(event) {
    event.preventDefault();
    if (inFlight.current) return;
    if (!username.trim() || !password) {
      setError('Enter your username and password.');
      return;
    }

    inFlight.current = true;
    setSubmitting(true);
    setError('');
    clearNotice();
    try {
      await login(username.trim(), password);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err.code === 'invalid_credentials' ? INVALID_CREDENTIALS_MESSAGE : err.message);
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  }

  return (
    <div className="login-page">
      <form className="card login-card" onSubmit={handleSubmit} noValidate aria-labelledby="login-title">
        <h1 id="login-title">Visitor Management</h1>
        <p className="muted">Sign in to continue.</p>

        <Alert type="info">{notice}</Alert>
        <Alert type="error">{error}</Alert>

        <div className="field">
          <label htmlFor="username">Username</label>
          <input
            id="username"
            type="text"
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>Login</button>
      </form>
    </div>
  );
}
