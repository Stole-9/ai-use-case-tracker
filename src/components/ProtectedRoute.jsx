import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import Loading from './Loading.jsx';

// UI convenience only: the database enforces every permission.
export default function ProtectedRoute({ role }) {
  const { session, loading, profile, profileError } = useAuth();
  const location = useLocation();

  if (loading) return <Loading />;
  if (!session) return <Navigate to="/login" replace state={{ from: location }} />;

  if (role) {
    if (profileError) {
      return <p role="alert" className="text-rose-700 dark:text-rose-300">Could not load your profile.</p>;
    }
    if (!profile) return <Loading />;
    if (profile.role !== role) return <Navigate to="/" replace />;
  }

  return <Outlet />;
}
