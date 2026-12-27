import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Code2, Menu, X, LogOut } from 'lucide-react';
import { useApp } from '../context/AppContext';

const NAV_LINKS = [
  { to: '/', label: 'Home', end: true },
  { to: '/jobs', label: 'Jobs' },
  { to: '/developers', label: 'Developers' },
  { to: '/how-it-works', label: 'How It Works' },
  { to: '/pricing', label: 'Pricing' },
  { to: '/testimonials', label: 'Testimonials' },
  { to: '/contact', label: 'Contact' },
];

export function Navbar() {
  const { site, user, logoutUser } = useApp();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  const dashboardPath = user?.role === 'company' ? '/company/dashboard' : '/profile';

  const handleLogout = async () => {
    await logoutUser();
    setOpen(false);
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-40 bg-slate-900/95 backdrop-blur border-b border-slate-800">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2.5 text-white font-display font-bold text-lg tracking-tight">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-sm">
            <Code2 className="h-5 w-5" />
          </span>
          <span>{site.siteName}</span>
        </Link>

        <nav className="hidden lg:flex items-center gap-1">
          {NAV_LINKS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `px-3 py-2 rounded-lg text-sm font-medium transition ${
                  isActive ? 'text-white bg-slate-800' : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden lg:flex items-center gap-3">
          {user ? (
            <>
              <Link
                to={dashboardPath}
                className="flex items-center gap-2.5 rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-left hover:bg-slate-800 transition"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                  {user.fullName.charAt(0).toUpperCase()}
                </span>
                <div className="leading-tight">
                  <div className="text-xs font-semibold text-white max-w-[120px] truncate">{user.fullName}</div>
                  <div className="text-[11px] text-slate-400 capitalize">{user.role}</div>
                </div>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 px-3 py-2 text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800 transition cursor-pointer"
                title="Sign out"
              >
                <LogOut className="h-3.5 w-3.5" />
                Logout
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="rounded-xl px-4 py-2 text-sm font-medium text-slate-200 hover:text-white hover:bg-slate-800 transition"
              >
                Login
              </Link>
              <Link to="/register" className="btn-primary !py-2">
                Register
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="lg:hidden rounded-lg p-2 text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
          aria-label="Toggle navigation"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open && (
        <div className="lg:hidden border-t border-slate-800 bg-slate-900 px-4 py-4 space-y-1">
          {NAV_LINKS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                `block rounded-lg px-3 py-2 text-sm font-medium ${
                  isActive ? 'bg-slate-800 text-white' : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
          <div className="pt-3 mt-3 border-t border-slate-800 flex flex-col gap-2">
            {user ? (
              <>
                <Link
                  to={dashboardPath}
                  onClick={() => setOpen(false)}
                  className="btn-primary w-full"
                >
                  {user.role === 'company' ? 'Company Dashboard' : 'My Profile'}
                </Link>
                {user.role === 'developer' && (
                  <Link to="/applications" onClick={() => setOpen(false)} className="rounded-xl border border-slate-700 px-4 py-2 text-center text-sm text-slate-200">
                    My Applications
                  </Link>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="rounded-xl border border-slate-700 px-4 py-2 text-sm text-rose-300 hover:bg-slate-800 cursor-pointer"
                >
                  Logout
                </button>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link to="/login" onClick={() => setOpen(false)} className="rounded-xl border border-slate-700 px-4 py-2 text-center text-sm text-white">
                  Login
                </Link>
                <Link to="/register" onClick={() => setOpen(false)} className="btn-primary">
                  Register
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
