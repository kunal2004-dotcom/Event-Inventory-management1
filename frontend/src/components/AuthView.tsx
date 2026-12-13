import { useState, type FormEvent } from 'react';
import { CalendarDays, Lock, Mail, Sparkles, Ticket, User as UserIcon } from 'lucide-react';
import { ApiError, apiClient } from '../api/client';
import type { AuthResponse } from '../types';

interface AuthViewProps {
  onSuccess: (auth: AuthResponse) => void;
}

export function AuthView({ onSuccess }: AuthViewProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const auth =
        mode === 'login'
          ? await apiClient.login({ email, password })
          : await apiClient.register({ name, email, password });
      onSuccess(auth);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to authenticate');
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (role: 'user' | 'admin') => {
    setMode('login');
    setError(null);
    if (role === 'admin') {
      setEmail('admin@eventhub.com');
      setPassword('Admin@123');
    } else {
      setEmail('alex@eventhub.com');
      setPassword('User@123');
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center px-4 py-12 relative overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(99,102,241,0.18),_transparent_45%),radial-gradient(circle_at_bottom_right,_rgba(236,72,153,0.14),_transparent_45%)] pointer-events-none" />

      <div className="relative w-full max-w-4xl grid md:grid-cols-2 rounded-3xl border border-slate-800 bg-slate-900/90 backdrop-blur-xl shadow-2xl overflow-hidden">
        <div className="p-8 md:p-10 bg-gradient-to-br from-indigo-600 via-indigo-700 to-slate-900 flex flex-col justify-between text-white">
          <div>
            <div className="inline-flex items-center gap-2.5 rounded-full bg-white/15 px-3.5 py-1.5 text-xs font-semibold tracking-wide uppercase backdrop-blur-sm">
              <Ticket className="h-4 w-4" />
              EventHub Live Pass
            </div>
            <h1 className="mt-6 text-3xl font-extrabold tracking-tight leading-tight">
              Reserve seats for unforgettable live experiences.
            </h1>
            <p className="mt-4 text-sm text-indigo-100/90 leading-relaxed">
              Browse curated concerts, global conferences, championship matches, and theatre premieres with instant seat confirmation.
            </p>
          </div>

          <div className="mt-8 space-y-3">
            <div className="flex items-center gap-3 text-sm text-indigo-100">
              <Sparkles className="h-4 w-4 text-amber-300 shrink-0" />
              <span>Real-time seat inventory & instant price lock</span>
            </div>
            <div className="flex items-center gap-3 text-sm text-indigo-100">
              <CalendarDays className="h-4 w-4 text-emerald-300 shrink-0" />
              <span>Flexible self-service cancellation before showtime</span>
            </div>
          </div>
        </div>

        <div className="p-8 md:p-10">
          <div
            role="tablist"
            aria-label="Authentication mode"
            className="flex gap-2 p-1 rounded-xl bg-slate-800/80 border border-slate-700/60"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`flex-1 py-2 text-sm font-semibold rounded-lg transition ${
                mode === 'login'
                  ? 'bg-indigo-600 text-white shadow'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`flex-1 py-2 text-sm font-semibold rounded-lg transition ${
                mode === 'register'
                  ? 'bg-indigo-600 text-white shadow'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Create Account
            </button>
          </div>

          <div className="mt-6">
            <h2 className="text-2xl font-bold text-white">
              {mode === 'login' ? 'Welcome back' : 'Create your account'}
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              {mode === 'login'
                ? 'Sign in to explore upcoming events and manage bookings.'
                : 'Register in seconds to start booking tickets.'}
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {mode === 'register' && (
              <div>
                <label htmlFor="auth-name" className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Full Name
                </label>
                <div className="mt-1.5 relative">
                  <UserIcon className="h-4 w-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    id="auth-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex Rivera"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950/70 pl-10 pr-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                  />
                </div>
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
                Email Address
              </label>
              <div className="mt-1.5 relative">
                <Mail className="h-4 w-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950/70 pl-10 pr-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                />
              </div>
            </div>

            <div>
              <label htmlFor="auth-password" className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
                Password
              </label>
              <div className="mt-1.5 relative">
                <Lock className="h-4 w-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950/70 pl-10 pr-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 py-2.5 px-4 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 transition"
            >
              {loading ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-800">
            <p className="text-xs text-slate-400 mb-2.5">Quick Demo Credentials:</p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => fillDemo('user')}
                className="rounded-lg border border-slate-700 bg-slate-800/60 hover:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 transition"
              >
                Fill Demo User
              </button>
              <button
                type="button"
                onClick={() => fillDemo('admin')}
                className="rounded-lg border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 px-3 py-2 text-xs font-medium text-amber-200 transition"
              >
                Fill Demo Admin
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
