import { CalendarDays, LogOut, Menu, ShieldCheck, Ticket, X } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { motionSpring } from '../lib/motion';

interface NavLinkItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}

export function Navbar() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const shouldReduceMotion = useReducedMotion();

  const navItems: NavLinkItem[] = [
    { to: '/', label: 'Upcoming events', icon: CalendarDays },
    { to: '/my-bookings', label: 'My bookings', icon: Ticket },
    ...(user?.role === 'admin'
      ? [{ to: '/admin', label: 'Admin studio', icon: ShieldCheck }]
      : []),
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-[#021024] text-white">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-8">
          <Link
            to="/"
            className="flex items-center gap-2.5 text-white transition-colors hover:text-[#60A5FA]"
          >
            <svg
              aria-hidden="true"
              width="26"
              height="26"
              viewBox="0 0 24 24"
              fill="none"
              className="shrink-0 text-[#026CDF]"
            >
              <rect x="2" y="4" width="20" height="16" rx="4" fill="currentColor" />
              <path
                d="M7.5 9.5h9M12 9.5v6"
                stroke="#FFFFFF"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
            <span className="font-display text-lg font-bold tracking-tight">EventCraft</span>
          </Link>

          <nav aria-label="Primary navigation" className="hidden items-center gap-1 md:flex">
            {navItems.map((item) => {
              const isActive = location.pathname === item.to;
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`relative flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? 'text-white'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="nav-active-pill"
                      transition={shouldReduceMotion ? { duration: 0 } : motionSpring.highlight}
                      className="absolute inset-0 rounded-lg bg-[#026CDF]"
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-2">
                    <Icon className="h-4 w-4" strokeWidth={1.75} />
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="hidden items-center gap-4 md:flex">
          {user && (
            <div className="flex items-center gap-2.5 text-sm">
              <span className="font-medium text-white">{user.name}</span>
              <span className="font-mono-tabular rounded border border-white/20 bg-white/10 px-2 py-0.5 text-xs text-slate-200">
                {user.role}
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/5 px-3 py-1.5 text-sm font-medium text-white transition-[background-color,transform] duration-100 hover:bg-white/15 active:scale-[0.97] motion-reduce:active:scale-100"
          >
            <LogOut className="h-4 w-4 text-slate-300" strokeWidth={1.75} />
            Sign out
          </button>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileOpen}
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/20 bg-white/10 text-white md:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-white/10 bg-[#091936] px-4 py-3 md:hidden">
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            {navItems.map((item) => {
              const isActive = location.pathname === item.to;
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    isActive ? 'bg-[#026CDF] text-white' : 'text-slate-200 hover:bg-white/10'
                  }`}
                >
                  <Icon className="h-4 w-4" strokeWidth={1.75} />
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-3">
            {user && (
              <div className="text-sm text-white">
                <span className="font-medium">{user.name}</span>
                <span className="ml-2 font-mono-tabular text-xs text-slate-300">
                  ({user.role})
                </span>
              </div>
            )}
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-sm font-medium text-white"
            >
              <LogOut className="h-4 w-4" strokeWidth={1.75} />
              Sign out
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
