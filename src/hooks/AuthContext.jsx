import { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import { login as loginRequest } from '../services/api.js';
import { setAuthExpiredHandler, SESSION_EXPIRED_MESSAGE } from '../services/apiClient.js';
import { clearSession, getSession, saveSession } from '../services/sessionStore.js';
import { parseUtc } from '../services/dateUtils.js';

export const AuthContext = createContext(null);

const MAX_TIMER_MS = 2 ** 31 - 1; // setTimeout limit

function isExpired(session) {
  const expires = parseUtc(session?.expiresAtUtc);
  return !expires || expires.getTime() <= Date.now();
}

function loadValidSession() {
  const session = getSession();
  if (session && session.token && !isExpired(session)) return session;
  clearSession();
  return null;
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(loadValidSession);
  const [notice, setNotice] = useState('');

  const endSession = useCallback((message = '') => {
    clearSession();
    setSession(null);
    setNotice(message);
  }, []);

  // Lets apiClient end the session when the API answers 401 unauthorized.
  useEffect(() => {
    setAuthExpiredHandler(() => endSession(SESSION_EXPIRED_MESSAGE));
    return () => setAuthExpiredHandler(null);
  }, [endSession]);

  // Auto-logout when the token expires.
  useEffect(() => {
    if (!session) return undefined;
    const remaining = parseUtc(session.expiresAtUtc).getTime() - Date.now();
    if (remaining <= 0) {
      endSession(SESSION_EXPIRED_MESSAGE);
      return undefined;
    }
    const timer = setTimeout(() => {
      if (isExpired(session)) endSession(SESSION_EXPIRED_MESSAGE);
      else setSession({ ...session }); // timer was capped; schedule again
    }, Math.min(remaining, MAX_TIMER_MS));
    return () => clearTimeout(timer);
  }, [session, endSession]);

  const login = useCallback(async (username, password) => {
    const data = await loginRequest(username, password);
    const next = {
      token: data.token,
      username: data.username,
      role: data.role,
      expiresAtUtc: data.expiresAtUtc,
    };
    saveSession(next);
    setNotice('');
    setSession(next);
    return next;
  }, []);

  const logout = useCallback(() => endSession(''), [endSession]);

  const value = useMemo(
    () => ({
      user: session ? { username: session.username, role: session.role } : null,
      isAuthenticated: Boolean(session),
      isAdmin: session?.role === 'Admin',
      notice,
      clearNotice: () => setNotice(''),
      login,
      logout,
    }),
    [session, notice, login, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
