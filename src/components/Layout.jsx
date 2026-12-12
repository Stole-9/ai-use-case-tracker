import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { alertBox, btnPrimary, btnSecondary, chip } from '../lib/ui.js';
import Footer from './Footer.jsx';
import { DashboardIcon, ListIcon, PlusIcon, ReviewIcon } from './icons.jsx';
import ThemeToggle from './ThemeToggle.jsx';

const APP_NAME = 'AI Use Case Tracker';

// A bottom tab on small screens, a sidebar row on large ones.
const linkClass = ({ isActive }) =>
  `flex flex-1 flex-col items-center gap-1 rounded-xl px-3 py-2 text-xs font-medium transition duration-150 ease-out lg:flex-none lg:flex-row lg:gap-3 lg:text-sm ${
    isActive
      ? 'bg-brand-600/10 text-brand-600 dark:text-indigo-300'
      : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-white/5'
  }`;

const initials = (name) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');

export default function Layout() {
  const { session, profile, profileError, signOut } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const manager = profile?.role === 'manager';
  const name = profile?.full_name ?? session?.user.email;

  async function handleSignOut() {
    await signOut();
    // Replaces the redirect state, so the next login does not reopen this page.
    navigate('/login', { replace: true });
  }

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      {/* Convenience only: the database decides what a manager can see. */}
      {session && (
        <nav
          aria-label="Main"
          className="fixed inset-x-0 bottom-0 z-20 flex gap-1 border-t border-zinc-900/10 bg-white p-2 max-lg:with-badge:pb-16 lg:inset-y-0 lg:right-auto lg:w-60 lg:flex-col lg:border-t-0 lg:border-r lg:p-4 dark:border-white/10 dark:bg-zinc-900"
        >
          <span className="mb-6 hidden px-3 font-semibold lg:block">{APP_NAME}</span>
          {manager && (
            <NavLink to="/dashboard" className={linkClass}>
              <DashboardIcon />
              Dashboard
            </NavLink>
          )}
          <NavLink to="/" end className={linkClass}>
            <ListIcon />
            My use cases
          </NavLink>
          {manager && (
            <NavLink to="/review" className={linkClass}>
              <ReviewIcon />
              Review
            </NavLink>
          )}
        </nav>
      )}

      {/* The bottom padding leaves room for the tab bar and the floating button. */}
      <div className={`flex min-h-screen flex-col ${session ? 'pb-36 max-lg:with-badge:pb-50 lg:pb-0 lg:pl-60' : 'max-lg:with-badge:pb-16'}`}>
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-zinc-900/5 bg-white px-4 py-3 sm:px-6 lg:px-8 dark:border-white/10 dark:bg-zinc-900">
          {/* On large screens the sidebar already shows the name. */}
          <span className={`whitespace-nowrap text-sm font-semibold sm:text-base ${session ? 'lg:invisible' : ''}`}>{APP_NAME}</span>
          <div className="flex items-center gap-2">
            {/* In the top bar on small screens, at the bottom of the sidebar on large ones. */}
            {session && (
              <div className="flex items-center gap-2 text-sm lg:fixed lg:bottom-0 lg:left-0 lg:w-60 lg:gap-3 lg:p-4">
                <span
                  aria-hidden="true"
                  title={name}
                  className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-600 text-xs font-semibold text-white lg:size-9"
                >
                  {initials(name ?? '')}
                </span>
                <span className="sr-only min-w-0 flex-col items-end sm:not-sr-only sm:flex lg:items-start">
                  <span className="max-w-24 truncate font-medium sm:max-w-40">{name}</span>
                  {profile && <span className={`${chip} hidden capitalize sm:inline`}>{profile.role}</span>}
                </span>
              </div>
            )}
            <ThemeToggle />
            {session && (
              <button type="button" onClick={handleSignOut} className={`${btnSecondary} whitespace-nowrap`}>
                Log out
              </button>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
          {profileError && (
            <p role="alert" className={`mb-4 ${alertBox}`}>
              Could not load your profile. Refresh the page to try again.
            </p>
          )}
          <Outlet />
        </main>
        <Footer />
      </div>

      {session && !pathname.startsWith('/use-cases/') && (
        <Link
          to="/use-cases/new"
          aria-label="New use case"
          className={`${btnPrimary} fixed bottom-20 with-badge:bottom-34 left-1/2 z-20 -translate-x-1/2 gap-1 rounded-full! shadow-lg lg:hidden!`}
        >
          <PlusIcon />
          New
        </Link>
      )}
    </div>
  );
}
