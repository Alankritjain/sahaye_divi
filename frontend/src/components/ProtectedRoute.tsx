import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useAuthStore, type UserRole } from '@/store/authStore';

interface ProtectedRouteProps {
  roles?: UserRole[];
}

export default function ProtectedRoute({ roles }: ProtectedRouteProps) {
  const { isAuthenticated, user, sessionChecked, loadMe } = useAuthStore();
  const location = useLocation();
  const [error, setError] = useState(false);
  const check = () => { setError(false); void loadMe().catch(() => setError(true)); };
  useEffect(() => { if (!sessionChecked) check(); }, [sessionChecked]);

  if (!sessionChecked) return <div className="card m-8" role="status">{error ? <>Unable to verify your session. <button className="btn-outline" onClick={check}>Retry</button></> : 'Verifying your session…'}</div>;

  if (!isAuthenticated || !user) {
    return <Navigate to={`/login?redirect=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  }

  if (roles && !roles.includes(user.role)) {
    return <Navigate to="/unauthorized" replace />;
  }

  return <Outlet />;
}
