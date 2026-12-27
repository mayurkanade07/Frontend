import { useContext } from 'react';
import { AuthContext } from './AuthContext.jsx';

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>.');
  return context;
}

// Role-aware gating helper: true when the signed-in user has one of the allowed roles.
export function hasRole(user, roles) {
  return Boolean(user) && (!roles || roles.length === 0 || roles.includes(user.role));
}
