import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';

export type AuthMode = 'login' | 'signup';

interface AuthModalProps {
  mode: AuthMode | null;
  onClose: () => void;
}

export function AuthModal({ mode, onClose }: AuthModalProps) {
  const [activeMode, setActiveMode] = useState<AuthMode>(mode ?? 'login');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!mode) return;

    setActiveMode(mode);
    setSubmitted(false);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mode, onClose]);

  if (!mode) return null;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitted(true);
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#0B131E]/65 px-4 py-6 backdrop-blur-sm"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        className="surface-card relative w-full max-w-md rounded-3xl p-6 shadow-2xl sm:p-8"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-2 text-slate-500 hover:bg-slate-100 hover:text-[#0B131E]"
          aria-label="Close sign in dialog"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-6">
          <div className="font-ledger text-xs font-semibold uppercase tracking-widest text-[#0F5132]">
            TaxDesk account
          </div>
          <h2 id="auth-modal-title" className="mt-2 font-editorial text-3xl font-medium text-[#0B131E]">
            {activeMode === 'login' ? 'Welcome back' : 'Create your account'}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            {activeMode === 'login'
              ? 'Sign in to continue to your TaxDesk workspace.'
              : 'Get ready to manage your work with TaxDesk.'}
          </p>
        </div>

        <div className="mb-6 grid grid-cols-2 rounded-xl bg-[#F6F5F0] p-1">
          {(['login', 'signup'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => {
                setActiveMode(tab);
                setSubmitted(false);
              }}
              className={`rounded-lg px-3 py-2 text-sm font-semibold capitalize transition-colors ${
                activeMode === tab ? 'bg-white text-[#0F5132] shadow-sm' : 'text-slate-600 hover:text-[#0B131E]'
              }`}
              aria-pressed={activeMode === tab}
            >
              {tab === 'login' ? 'Log in' : 'Sign up'}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block">
            <span className="td-label">Email address</span>
            <input
              type="email"
              name="email"
              autoComplete="email"
              required
              className="td-input"
              placeholder="you@studio.in"
            />
          </label>
          <label className="block">
            <span className="td-label">Password</span>
            <input
              type="password"
              name="password"
              autoComplete={activeMode === 'login' ? 'current-password' : 'new-password'}
              minLength={8}
              required
              className="td-input"
              placeholder="At least 8 characters"
            />
          </label>

          {submitted && (
            <p role="status" className="rounded-xl border border-[#B45309]/25 bg-[#FFFBEB] px-3.5 py-3 text-sm text-[#92400E]">
              Account access isn’t connected yet. Your details haven’t been sent or saved.
            </p>
          )}

          <button
            type="submit"
            className="btn-press w-full rounded-full bg-[#0F5132] px-5 py-3 text-base font-semibold text-white hover:bg-[#0B3F27]"
          >
            {activeMode === 'login' ? 'Log in' : 'Create account'}
          </button>
        </form>

        <p className="mt-5 text-center text-xs leading-relaxed text-slate-500">
          This is a preview of the account experience; no account or password is created.
        </p>
      </section>
    </div>
  );
}
