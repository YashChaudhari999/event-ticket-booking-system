import { ArrowRight, Lock, Mail, User as UserIcon } from 'lucide-react';
import { motion } from 'motion/react';
import { useState, type FormEvent } from 'react';
import { ApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { errorShakeVariants, motionScale, motionSpring, motionTween } from '../lib/motion';

type AuthMode = 'login' | 'register';

export function AuthPage() {
  const { login, register } = useAuth();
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
    <main className="min-h-screen bg-[#F7F4EE] px-4 py-10 sm:px-6 lg:py-16">
      <div className="mx-auto grid max-w-5xl items-center gap-10 lg:grid-cols-[1.1fr_0.9fr]">
        <section className="space-y-6">
          <div className="inline-flex items-center gap-2.5 text-[#C2410C]">
            <svg
              aria-hidden="true"
              width="28"
              height="28"
              viewBox="0 0 24 24"
              fill="none"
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
            <span className="text-lg font-semibold tracking-tight text-[#1C1917]">
              EventCraft Box Office
            </span>
          </div>

          <h1 className="text-4xl leading-[1.06] tracking-tight text-[#1C1917] sm:text-5xl">
            Reserve seats for live concerts, summits, sports, and stage shows.
          </h1>

          <p className="max-w-lg text-base leading-relaxed text-[#57534E]">
            Browse verified upcoming events, lock in transparent ticket pricing at booking time,
            and manage cancellations directly from your passbook.
          </p>

          <div className="rounded-2xl border border-[rgba(28,25,23,0.11)] bg-[#FDFBF7] p-5 shadow-[0_1px_3px_rgba(28,25,23,0.04)]">
            <h2 className="text-sm font-medium text-[#1C1917]">
              Quick preview accounts (seeded for evaluation)
            </h2>
            <p className="mt-1 text-xs text-[#78716C]">
              Register a fresh account on the right, or populate a seeded role to inspect user
              booking and admin inventory workflows.
            </p>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => applyDemoCredentials('demo@eventcraft.local', 'Demo@12345')}
                className="rounded-lg border border-[rgba(28,25,23,0.14)] bg-[#EFE9DF]/70 px-3 py-1.5 text-xs font-medium text-[#1C1917] transition-colors hover:bg-[#EFE9DF]"
              >
                Use attendee account
              </button>
              <button
                type="button"
                onClick={() => applyDemoCredentials('admin@eventcraft.local', 'Admin@12345')}
                className="rounded-lg border border-[rgba(28,25,23,0.14)] bg-[#EFE9DF]/70 px-3 py-1.5 text-xs font-medium text-[#1C1917] transition-colors hover:bg-[#EFE9DF]"
              >
                Use admin studio account
              </button>
            </div>
          </div>
        </section>

        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={motionTween.entrance}
          className="rounded-2xl border border-[rgba(28,25,23,0.11)] bg-[#FDFBF7] p-6 shadow-[0_8px_24px_rgba(28,25,23,0.05)] sm:p-8"
        >
          <div
            role="tablist"
            aria-label="Authentication mode"
            className="grid grid-cols-2 gap-1 rounded-xl border border-[rgba(28,25,23,0.1)] bg-[#EFE9DF]/70 p-1"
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
                  className={`relative rounded-lg py-2 text-sm font-medium transition-colors ${
                    active ? 'text-[#1C1917]' : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="auth-mode-pill"
                      transition={motionSpring.highlight}
                      className="absolute inset-0 rounded-lg bg-[#FDFBF7] shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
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
            {mode === 'register' && (
              <div>
                <label htmlFor="auth-name" className="block text-sm font-medium text-[#1C1917]">
                  Full name
                </label>
                <div className="relative mt-1.5">
                  <UserIcon
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#78716C]"
                    strokeWidth={1.5}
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
                    className="h-10 w-full rounded-lg border border-[rgba(28,25,23,0.14)] bg-[#FDFBF7] pl-9 pr-3 text-sm text-[#1C1917] placeholder:text-[#78716C]/70"
                  />
                </div>
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-sm font-medium text-[#1C1917]">
                Email address
              </label>
              <div className="relative mt-1.5">
                <Mail
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#78716C]"
                  strokeWidth={1.5}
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
                  className="h-10 w-full rounded-lg border border-[rgba(28,25,23,0.14)] bg-[#FDFBF7] pl-9 pr-3 text-sm text-[#1C1917] placeholder:text-[#78716C]/70"
                />
              </div>
            </div>

            <div>
              <label htmlFor="auth-password" className="block text-sm font-medium text-[#1C1917]">
                Password
              </label>
              <div className="relative mt-1.5">
                <Lock
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#78716C]"
                  strokeWidth={1.5}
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
                  className="h-10 w-full rounded-lg border border-[rgba(28,25,23,0.14)] bg-[#FDFBF7] pl-9 pr-3 text-sm text-[#1C1917] placeholder:text-[#78716C]/70"
                />
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-[#B91C1C]/25 bg-[#B91C1C]/8 px-3.5 py-2.5 text-sm text-[#991B1B]"
              >
                {error}
              </div>
            )}

            <motion.button
              type="submit"
              disabled={submitting}
              whileTap={submitting ? undefined : { transform: `scale(${motionScale.press})` }}
              transition={motionSpring.press}
              className="mt-2 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#C2410C] px-4 text-sm font-medium text-white transition-colors hover:bg-[#9A3412] disabled:cursor-not-allowed disabled:opacity-60"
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
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
            </motion.button>
          </motion.form>
        </motion.section>
      </div>
    </main>
  );
}
