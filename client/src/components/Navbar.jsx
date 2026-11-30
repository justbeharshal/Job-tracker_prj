import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

function initials(name = '') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join('')
    .toUpperCase() || 'U';
}

export default function Navbar() {
  const { user, clearSession } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => setMenuOpen(false), [location.pathname]);

  function logout() {
    clearSession();
    navigate('/login', { replace: true });
  }

  function openAddApplication() {
    navigate('/dashboard', { state: { openAddApplication: true } });
  }

  const links = [
    { label: 'Dashboard', to: '/dashboard', icon: 'space_dashboard', active: location.pathname === '/dashboard' && !location.hash },
    { label: 'Board', to: '/board', icon: 'view_kanban', active: location.pathname === '/board' },
    { label: 'Applications', to: '/applications', icon: 'work', active: location.pathname === '/applications' || location.pathname.startsWith('/applications/') },
    { label: 'Analytics', to: '/dashboard#analytics', icon: 'monitoring', active: location.hash === '#analytics' },
    { label: 'Profile', to: '/profile', icon: 'person', active: location.pathname === '/profile' },
  ];

  return (
    <header className="sticky top-0 z-30 border-b-2 border-on-surface bg-surface/95 backdrop-blur-xl">
      <div className="mx-auto flex min-h-[68px] max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <Link to="/dashboard" className="group flex min-w-0 items-center gap-2.5">
          <span className="material-symbols-outlined flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-on-surface bg-primary-container text-on-primary-container shadow-brutal-sm transition-transform group-hover:-rotate-6 group-hover:scale-105">
            work
          </span>
          <span className="max-w-[155px] truncate font-space text-sm font-bold tracking-tight text-on-surface sm:max-w-none sm:text-base">
            Job Application Tracker
          </span>
        </Link>

        <nav aria-label="Main navigation" className="hidden items-center gap-1 lg:flex">
          {links.map((link) => (
            <Link
              key={link.label}
              to={link.to}
              aria-current={link.active ? 'page' : undefined}
              className={`rounded-full px-3.5 py-2 font-dm text-sm font-semibold transition-all duration-200 hover:-translate-y-0.5 hover:bg-primary-fixed ${link.active ? 'border-2 border-on-surface bg-primary-fixed text-on-primary-fixed-variant shadow-brutal-sm' : 'text-on-surface-variant'}`}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={openAddApplication}
            className="inline-flex items-center gap-1.5 rounded-xl border-2 border-on-surface bg-primary-container px-2.5 py-2 font-space text-xs font-bold text-on-primary shadow-brutal-sm transition-all hover:-translate-y-0.5 hover:shadow-brutal sm:gap-2 sm:px-3.5 sm:text-sm"
          >
            <span className="material-symbols-outlined text-base">add</span>
            <span className="hidden sm:inline">Add Application</span>
            <span className="sm:hidden">Add</span>
          </button>
          <Link
            to="/profile"
            aria-label="Open profile settings"
            className="flex items-center gap-2 rounded-full border-2 border-on-surface bg-surface-container-lowest py-1 pl-1 pr-1 shadow-brutal-sm transition-all hover:-translate-y-0.5 hover:bg-primary-fixed"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full border border-on-surface bg-tertiary-fixed font-space text-lg font-bold text-on-surface">
              {initials(user?.name)}
            </span>
          </Link>
          <button
            type="button"
            onClick={logout}
            className="hidden rounded-xl border-2 border-on-surface bg-surface-container-lowest px-3 py-2 font-space text-xs font-bold text-on-surface shadow-brutal-sm transition-all hover:-translate-y-0.5 hover:bg-error-container sm:inline-flex"
          >
            Logout
          </button>
          <button
            type="button"
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
            className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-on-surface bg-surface-container-lowest shadow-brutal-sm lg:hidden"
          >
            <span className="material-symbols-outlined">{menuOpen ? 'close' : 'menu'}</span>
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav aria-label="Mobile navigation" className="border-t-2 border-on-surface bg-surface px-4 py-3 shadow-brutal-sm animate-fade-in lg:hidden">
          <div className="mx-auto grid max-w-7xl grid-cols-2 gap-2 sm:grid-cols-4">
            {links.map((link) => (
              <Link
                key={link.label}
                to={link.to}
                aria-current={link.active ? 'page' : undefined}
                className={`flex items-center gap-2 rounded-xl border-2 px-3 py-2.5 font-dm text-sm font-bold transition-all ${link.active ? 'border-on-surface bg-primary-fixed text-on-primary-fixed-variant shadow-brutal-sm' : 'border-transparent text-on-surface-variant hover:border-on-surface hover:bg-surface-container-lowest'}`}
              >
                <span className="material-symbols-outlined text-lg">{link.icon}</span>
                {link.label}
              </Link>
            ))}
            <button type="button" onClick={logout} className="col-span-2 rounded-xl border-2 border-on-surface bg-surface-container-lowest px-3 py-2.5 text-left font-dm text-sm font-bold shadow-brutal-sm sm:col-span-4">
              Log out
            </button>
          </div>
        </nav>
      )}
    </header>
  );
}
