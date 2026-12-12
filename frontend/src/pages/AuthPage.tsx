import { ArrowRight, Lock, Mail, ShieldCheck, User as UserIcon } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useState, type FormEvent } from 'react';
import { ApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { errorShakeVariants, motionSpring, motionTween } from '../lib/motion';

type AuthMode = 'login' | 'register';

export function AuthPage() {
  const { login, register } = useAuth();
  const shouldReduceMotion = useReducedMotion();
  const [mode, setMode] = useState<AuthMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setError(null);
  };

  const applyDemoCredentials = (demoEmail: string, demoPassword: string) => {
    setMode('login');
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'register' && name.trim().length < 2) {
      setError('Name must be at least 2 characters');
      setShakeKey((k) => k + 1);
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email.trim(), password);
      } else {
        await register(name.trim(), email.trim(), password);
      }
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'Unable to reach the server. Please try again.';
      setError(msg);
      setShakeKey((k) => k + 1);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#021024] px-4 py-10 text-white sm:px-6 lg:py-16">
      <div className="mx-auto grid max-w-5xl items-center gap-10 lg:grid-cols-[1.1fr_0.9fr]">
        <section className="space-y-6">
          <div className="inline-flex items-center gap-2.5">
            <svg
              aria-hidden="true"
              width="28"
              height="28"
              viewBox="0 0 24 24"
              fill="none"
              className="text-[#026CDF]"
            >
              <rect x="2" y="4" width="20" height="16" rx="4" fill="currentColor" />
              <path
                d="M7.5 9.5h9M12 9.5v6"
                stroke="#FFFFFF"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
            <span className="font-display text-xl font-bold tracking-tight text-white">
              EventCraft Box Office
            </span>
          </div>

          <h1 className="text-4xl font-bold leading-[1.08] tracking-tight text-white sm:text-5xl">
            Live concerts, sports, theatre, and summits — verified at face value.
          </h1>

          <p className="max-w-lg text-base leading-relaxed text-slate-300">
            Browse real-time seat inventory, lock tickets during an 8-minute hold window, and
            access mobile admission passes with instant calendar export.
          </p>

          <div className="rounded-2xl border border-white/15 bg-[#091936] p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <ShieldCheck className="h-4 w-4 text-[#60A5FA]" strokeWidth={2} />
              <span>Quick preview accounts (seeded for evaluation)</span>
            </div>
            <p className="mt-1 text-xs text-slate-300">
              Create your own account on the right, or populate a seeded role to inspect attendee
              booking and admin inventory workflows.
            </p>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => applyDemoCredentials('demo@eventcraft.local', 'Demo@12345')}
                className="rounded-lg border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/20"
              >
                Use attendee account
              </button>
              <button
                type="button"
                onClick={() => applyDemoCredentials('admin@eventcraft.local', 'Admin@12345')}
                className="rounded-lg border border-[#026CDF]/60 bg-[#026CDF]/25 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#026CDF]/40"
              >
                Use admin studio account
              </button>
            </div>
          </div>
        </section>

        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={shouldReduceMotion ? { duration: 0 } : motionTween.entrance}
          className="overflow-clip rounded-2xl border border-[#DCE2EC] bg-white p-6 text-[#12161F] shadow-[0_24px_60px_rgba(0,0,0,0.35)] sm:p-8"
        >
          <div
            role="tablist"
            aria-label="Authentication mode"
            className="grid grid-cols-2 gap-1 rounded-xl border border-[#DCE2EC] bg-[#F0F3F8] p-1"
          >
            {(['login', 'register'] as const).map((tab) => {
              const active = mode === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => switchMode(tab)}
                  className={`relative rounded-lg py-2 text-sm font-semibold transition-colors ${
                    active ? 'text-[#12161F]' : 'text-[#475569] hover:text-[#12161F]'
                  }`}
                >
                    {active && (
                      <motion.span
                        layoutId="auth-mode-pill"
                        transition={shouldReduceMotion ? { duration: 0 } : motionSpring.highlight}
                        className="absolute inset-0 rounded-lg bg-white shadow-[0_1px_2px_rgba(0,0,0,0.08)]"
                        aria-hidden="true"
                      />
                    )}
                  <span className="relative z-10">
                    {tab === 'login' ? 'Sign in' : 'Create account'}
                  </span>
                </button>
              );
            })}
          </div>

          <motion.form
            key={shakeKey}
            variants={errorShakeVariants}
            initial={shakeKey > 0 ? 'shake' : 'idle'}
            animate="idle"
            onSubmit={handleSubmit}
            className="mt-6 space-y-4"
            noValidate
          >
            <AnimatePresence initial={false}>
              {mode === 'register' && (
                <motion.div
                  key="auth-name-field"
                  initial={
                    shouldReduceMotion
                      ? false
                      : { opacity: 0, height: 0, filter: 'blur(3px)' }
                  }
                  animate={{ opacity: 1, height: 'auto', filter: 'blur(0px)' }}
                  exit={
                    shouldReduceMotion
                      ? undefined
                      : { opacity: 0, height: 0, filter: 'blur(3px)' }
                  }
                  transition={shouldReduceMotion ? { duration: 0 } : motionTween.disclosure}
                  className="overflow-clip"
                >
                  <label htmlFor="auth-name" className="block text-sm font-semibold text-[#12161F]">
                    Full name
                  </label>
                  <div className="relative mt-1.5">
                    <UserIcon
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                      strokeWidth={1.75}
                    />
                    <input
                      id="auth-name"
                      name="name"
                      type="text"
                      autoComplete="name"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Riya Sharma"
                      className="h-10 w-full rounded-lg border border-[#DCE2EC] bg-[#F8FAFC] pl-9 pr-3 text-sm text-[#12161F] placeholder:text-[#64748B]/70"
                    />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div>
              <label htmlFor="auth-email" className="block text-sm font-semibold text-[#12161F]">
                Email address
              </label>
              <div className="relative mt-1.5">
                <Mail
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                  strokeWidth={1.75}
                />
                <input
                  id="auth-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="h-10 w-full rounded-lg border border-[#DCE2EC] bg-[#F8FAFC] pl-9 pr-3 text-sm text-[#12161F] placeholder:text-[#64748B]/70"
                />
              </div>
            </div>

            <div>
              <label htmlFor="auth-password" className="block text-sm font-semibold text-[#12161F]">
                Password
              </label>
              <div className="relative mt-1.5">
                <Lock
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                  strokeWidth={1.75}
                />
                <input
                  id="auth-password"
                  name="password"
                  type="password"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'register' ? 'At least 6 characters' : 'Enter your password'}
                  className="h-10 w-full rounded-lg border border-[#DCE2EC] bg-[#F8FAFC] pl-9 pr-3 text-sm text-[#12161F] placeholder:text-[#64748B]/70"
                />
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-[#DC2626]/25 bg-[#DC2626]/8 px-3.5 py-2.5 text-sm text-[#B91C1C]"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#026CDF] px-4 text-sm font-semibold text-white transition-[background-color,transform] duration-100 hover:bg-[#0255B3] active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60 disabled:active:scale-100 motion-reduce:active:scale-100"
            >
              <span>
                {submitting
                  ? mode === 'login'
                    ? 'Signing in...'
                    : 'Creating account...'
                  : mode === 'login'
                    ? 'Sign in'
                    : 'Create account'}
              </span>
              <ArrowRight className="h-4 w-4" strokeWidth={2} />
            </button>
          </motion.form>
        </motion.section>
      </div>
    </main>
  );
}
