import React, { useState } from 'react';
import { AlertTriangle, KeyRound, LogIn, Mail, ShieldCheck, UserPlus } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

type AuthTab = 'login' | 'signup';

function mapFirebaseError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Invalid email or password.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'auth/network-request-failed':
      return 'Network error. Check your internet connection.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed.';
    default:
      return (err as Error)?.message || 'Authentication failed. Please try again.';
  }
}

export const AuthScreen: React.FC = () => {
  const { configured, signup, login, loginWithGoogle, resetPassword } = useAuth();
  const [tab, setTab] = useState<AuthTab>('login');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError('Email is required.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    if (tab === 'signup') {
      const cleanName = displayName.trim();
      if (cleanName.length < 3 || cleanName.length > 18) {
        setError('Soldier Callsign must be 3 to 18 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setBusy(true);
    try {
      if (tab === 'signup') {
        await signup(trimmedEmail, password, displayName);
      } else {
        await login(trimmedEmail, password);
      }
    } catch (err) {
      setError(mapFirebaseError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      await loginWithGoogle();
    } catch (err) {
      setError(mapFirebaseError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleForgotPassword = async () => {
    setError(null);
    setInfo(null);
    if (!email.trim()) {
      setError('Enter your email address first to reset your password.');
      return;
    }
    setBusy(true);
    try {
      await resetPassword(email);
      setInfo('Password reset email sent. Check your inbox.');
    } catch (err) {
      setError(mapFirebaseError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative z-20 flex h-dvh w-full items-center justify-center overflow-y-auto bg-gradient-to-b from-[#0b0f17]/92 via-[#0b0f17]/84 to-[#0b0f17]/95 p-4">
      <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#111827]/95 p-5 shadow-2xl backdrop-blur-md sm:p-6">
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-amber-400/50 bg-amber-500/15 text-amber-400">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-white">
              BLOCKOPS
            </h1>
            <p className="text-xs text-slate-400">
              Sign in or create an account to deploy
            </p>
          </div>
        </div>

        {!configured ? (
          <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-200">
            <div className="mb-1.5 flex items-center gap-2 font-bold text-amber-300">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>Firebase Auth Not Configured</span>
            </div>
            <p className="leading-relaxed text-amber-100/90">
              Add <code className="rounded bg-black/40 px-1 py-0.5">VITE_FIREBASE_API_KEY</code>,{' '}
              <code className="rounded bg-black/40 px-1 py-0.5">VITE_FIREBASE_AUTH_DOMAIN</code>,{' '}
              <code className="rounded bg-black/40 px-1 py-0.5">VITE_FIREBASE_PROJECT_ID</code>, and{' '}
              <code className="rounded bg-black/40 px-1 py-0.5">VITE_FIREBASE_APP_ID</code> to your{' '}
              <code className="rounded bg-black/40 px-1 py-0.5">.env</code> file and rebuild.
            </p>
          </div>
        ) : (
          <>
            {/* Mode Tabs */}
            <div className="mb-4 grid grid-cols-2 gap-1.5 rounded-xl border border-white/10 bg-[#0b0f17] p-1">
              <button
                type="button"
                onClick={() => {
                  setTab('login');
                  setError(null);
                  setInfo(null);
                }}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-colors ${
                  tab === 'login'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>Login</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('signup');
                  setError(null);
                  setInfo(null);
                }}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-colors ${
                  tab === 'signup'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Sign Up</span>
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              {tab === 'signup' && (
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                    Soldier Callsign
                  </label>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g. GhostAlpha"
                    minLength={3}
                    maxLength={18}
                    required
                    className="w-full rounded-lg border border-white/15 bg-[#0b0f17] px-3 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-amber-400"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                  Email
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-500" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="soldier@example.com"
                    required
                    className="w-full rounded-lg border border-white/15 bg-[#0b0f17] py-2 pr-3 pl-9 text-sm text-white placeholder-slate-500 outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                  Password
                </label>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-500" />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min. 6 characters"
                    minLength={6}
                    required
                    className="w-full rounded-lg border border-white/15 bg-[#0b0f17] py-2 pr-3 pl-9 text-sm text-white placeholder-slate-500 outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              {tab === 'signup' && (
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                    Confirm Password
                  </label>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat password"
                    minLength={6}
                    required
                    className="w-full rounded-lg border border-white/15 bg-[#0b0f17] px-3 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-amber-400"
                  />
                </div>
              )}

              {error && (
                <div className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
                  {error}
                </div>
              )}

              {info && (
                <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-xs text-emerald-200">
                  {info}
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-xl bg-amber-500 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-400 disabled:opacity-60"
              >
                {busy ? 'Authenticating...' : tab === 'signup' ? 'Create Account & Play' : 'Login & Deploy'}
              </button>
            </form>

            {tab === 'login' && (
              <div className="mt-2.5 text-right">
                <button
                  type="button"
                  onClick={handleForgotPassword}
                  disabled={busy}
                  className="text-xs font-medium text-amber-400 hover:text-amber-300"
                >
                  Forgot Password?
                </button>
              </div>
            )}

            <div className="my-4 flex items-center gap-2 text-[11px] text-slate-500">
              <div className="h-px flex-1 bg-white/10" />
              <span>OR</span>
              <div className="h-px flex-1 bg-white/10" />
            </div>

            <button
              type="button"
              onClick={handleGoogle}
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-white/10 disabled:opacity-60"
            >
              <span>Continue with Google</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
};
