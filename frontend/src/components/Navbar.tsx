import { CalendarDays, LogOut, ShieldCheck, Ticket, Menu, X } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { motionScale, motionSpring } from '../lib/motion';

interface NavLinkItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}

export function Navbar() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: NavLinkItem[] = [
    { to: '/', label: 'Upcoming events', icon: CalendarDays },
    { to: '/my-bookings', label: 'My bookings', icon: Ticket },
    ...(user?.role === 'admin'
      ? [{ to: '/admin', label: 'Admin studio', icon: ShieldCheck }]
      : []),
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-[rgba(28,25,23,0.1)] bg-[#F7F4EE]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-8">
          <Link
            to="/"
            className="flex items-center gap-2.5 text-[#1C1917] transition-colors hover:text-[#C2410C]"
          >
            <svg
              aria-hidden="true"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              className="shrink-0 text-[#C2410C]"
            >
              <path
                d="M3 7.5A2.5 2.5 0 0 1 5.5 5h13A2.5 2.5 0 0 1 21 7.5v2.1a2.4 2.4 0 0 0 0 4.8v2.1a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16.5v-2.1a2.4 2.4 0 0 0 0-4.8V7.5Z"
                stroke="currentColor"
                strokeWidth="1.75"
              />
              <path
                d="M9 5.5v13"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeDasharray="2.5 2.5"
              />
            </svg>
            <span className="text-[17px] font-semibold tracking-tight">EventCraft</span>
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
                      ? 'text-[#1C1917]'
                      : 'text-[#57534E] hover:bg-[#EFE9DF]/70 hover:text-[#1C1917]'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="nav-active-pill"
                      transition={motionSpring.highlight}
                      className="absolute inset-0 rounded-lg border border-[rgba(28,25,23,0.1)] bg-[#FDFBF7] shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-2">
                    <Icon className="h-4 w-4 text-[#78716C]" strokeWidth={1.5} />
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
              <span className="font-medium text-[#1C1917]">{user.name}</span>
              <span className="font-mono-tabular rounded border border-[rgba(28,25,23,0.12)] bg-[#EFE9DF] px-2 py-0.5 text-xs text-[#57534E]">
                {user.role}
              </span>
            </div>
          )}

          <motion.button
            type="button"
            onClick={logout}
            whileTap={{ transform: `scale(${motionScale.press})` }}
            transition={motionSpring.press}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[rgba(28,25,23,0.12)] bg-[#FDFBF7] px-3 py-1.5 text-sm font-medium text-[#1C1917] transition-colors hover:bg-[#EFE9DF]"
          >
            <LogOut className="h-4 w-4 text-[#57534E]" strokeWidth={1.5} />
            Sign out
          </motion.button>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileOpen}
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[rgba(28,25,23,0.12)] bg-[#FDFBF7] text-[#1C1917] md:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-[rgba(28,25,23,0.1)] bg-[#FDFBF7] px-4 py-3 md:hidden">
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
                    isActive
                      ? 'bg-[#EFE9DF] text-[#1C1917]'
                      : 'text-[#57534E] hover:bg-[#EFE9DF]/60'
                  }`}
                >
                  <Icon className="h-4 w-4 text-[#78716C]" strokeWidth={1.5} />
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <div className="mt-3 flex items-center justify-between border-t border-[rgba(28,25,23,0.08)] pt-3">
            {user && (
              <div className="text-sm">
                <span className="font-medium text-[#1C1917]">{user.name}</span>
                <span className="ml-2 font-mono-tabular text-xs text-[#78716C]">
                  ({user.role})
                </span>
              </div>
            )}
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[rgba(28,25,23,0.12)] bg-[#F7F4EE] px-3 py-1.5 text-sm font-medium text-[#1C1917]"
            >
              <LogOut className="h-4 w-4" strokeWidth={1.5} />
              Sign out
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
