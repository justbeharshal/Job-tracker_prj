import React from 'react';
import { Link } from 'react-router-dom';

export default function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="mt-auto border-t-2 border-on-surface bg-surface-container-lowest">
      <div className="mx-auto max-w-7xl px-5 py-8 sm:px-6 lg:px-8">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Link to="/dashboard" className="font-space font-bold text-on-surface hover:text-primary">
              Job Application Tracker
            </Link>
            <p className="mt-2 max-w-xs font-dm text-sm leading-relaxed text-on-surface-variant">
              Keep your applications moving forward with tactile clarity, organization, and visual precision.
            </p>
            <span className="mt-3 inline-flex items-center gap-2 rounded-full border-2 border-on-surface bg-tertiary-fixed px-3 py-1 font-dm text-[10px] font-bold uppercase tracking-wide text-on-surface shadow-brutal-sm">
              <span className="h-2 w-2 animate-pulse rounded-full bg-green-600" />
              All systems operational
            </span>
          </div>

          <div>
            <h2 className="font-dm text-xs font-bold uppercase tracking-[0.12em] text-on-surface">Workspace</h2>
            <ul className="mt-3 space-y-2 font-dm text-sm text-on-surface-variant">
              <li><Link className="transition-colors hover:text-primary" to="/dashboard">Dashboard</Link></li>
              <li><Link className="transition-colors hover:text-primary" to="/dashboard#applications">Applications</Link></li>
              <li><Link className="transition-colors hover:text-primary" to="/dashboard#analytics">Analytics</Link></li>
              <li><Link className="transition-colors hover:text-primary" to="/profile">Profile settings</Link></li>
            </ul>
          </div>

          <div>
            <h2 className="font-dm text-xs font-bold uppercase tracking-[0.12em] text-on-surface">Resources</h2>
            <ul className="mt-3 space-y-2 font-dm text-sm text-on-surface-variant">
              <li><Link className="transition-colors hover:text-primary" to="/dashboard#analytics">Insights</Link></li>
              <li><Link className="transition-colors hover:text-primary" to="/profile">Account settings</Link></li>
              <li><Link className="transition-colors hover:text-primary" to="/forgot-password">Password help</Link></li>
            </ul>
          </div>

          <div>
            <h2 className="font-dm text-xs font-bold uppercase tracking-[0.12em] text-on-surface">Stay organized</h2>
            <p className="mt-3 font-dm text-sm text-on-surface-variant">
              Small steps build unstoppable momentum. Keep your next move in sight.
            </p>
            <div className="mt-3 rounded-xl border-2 border-on-surface bg-primary-fixed px-3 py-2 shadow-brutal-sm transition-transform hover:-translate-y-1">
              <p className="font-space text-xs font-bold text-on-surface">Your next step starts here</p>
              <p className="mt-1 font-dm text-xs text-on-surface-variant">One application at a time.</p>
            </div>
          </div>
        </div>

        <div className="mt-7 flex flex-col gap-3 border-t border-outline-variant pt-4 text-xs text-on-surface-variant sm:flex-row sm:items-center sm:justify-between">
          <p>© {year} Job Application Tracker. Made with care and a little brutalist charm.</p>
          <div className="flex gap-4">
            <Link to="/profile" className="hover:text-primary">Privacy</Link>
            <Link to="/profile" className="hover:text-primary">Account terms</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
