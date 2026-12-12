import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import Loading from './Loading.jsx';

// The only post-login redirect: back to the requested page, or home.
export default function PublicOnlyRoute() {
  const { session, loading } = useAuth();
  const location = useLocation();

  if (loading) return <Loading />;
  if (session) return <Navigate to={location.state?.from ?? '/'} replace />;
  return <Outlet />;
}
