import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import Footer from './Footer.jsx';

const linkClass = ({ isActive }) =>
  isActive ? 'font-semibold underline' : 'text-slate-600 hover:underline';

export default function Layout() {
  const { session, profile, profileError, signOut } = useAuth();
  const navigate = useNavigate();

  async function handleSignOut() {
    await signOut();
    // Replaces the redirect state, so the next login does not reopen this page.
    navigate('/login', { replace: true });
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-3">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
            <span className="font-semibold">AI Use Case Tracker</span>
            {/* Convenience only: the database decides what a manager can see. */}
            {session && profile?.role === 'manager' && (
              <nav className="flex gap-4 whitespace-nowrap text-sm">
                <NavLink to="/" end className={linkClass}>
                  My use cases
                </NavLink>
                <NavLink to="/review" className={linkClass}>
                  Review
                </NavLink>
                <NavLink to="/dashboard" className={linkClass}>
                  Dashboard
                </NavLink>
              </nav>
            )}
          </div>
          {session && (
            <div className="flex items-center gap-3 text-sm">
              <span>{profile?.full_name ?? session.user.email}</span>
              <button
                type="button"
                onClick={handleSignOut}
                className="rounded border border-slate-300 px-3 py-1 hover:bg-slate-100"
              >
                Log out
              </button>
            </div>
          )}
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
        {profileError && (
          <p role="alert" className="mb-4 text-red-700">
            Could not load your profile. Refresh the page to try again.
          </p>
        )}
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
