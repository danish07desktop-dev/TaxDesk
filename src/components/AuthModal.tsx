import { useEffect, useState, type FormEvent } from 'react';
import { LoaderCircle, X } from 'lucide-react';
import type { PendingAuthAction } from '../utils/pendingAuthAction';

export type AuthMode = 'login' | 'signup' | 'forgot' | 'reset';

interface AuthModalProps {
  mode: AuthMode | null;
  onClose: () => void;
  onSubmit: (mode: AuthMode, email: string, password: string) => void;
  onClearFeedback: () => void;
  loading: boolean;
  error: string | null;
  successMessage: string | null;
  configurationError: string | null;
  pendingAuthAction: PendingAuthAction | null;
  onResendConfirmation?: (email: string) => Promise<void>;
}

export function AuthModal({
  mode,
  onClose,
  onSubmit,
  onClearFeedback,
  loading,
  error,
  successMessage,
  configurationError,
  pendingAuthAction,
  onResendConfirmation,
}: AuthModalProps) {
  const [activeMode, setActiveMode] = useState<AuthMode>(mode ?? 'login');
  const [displayMode, setDisplayMode] = useState<AuthMode | null>(mode);
  const [isClosing, setIsClosing] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [previousMode, setPreviousMode] = useState(mode);
  const [email, setEmail] = useState('');
  const [submittedEmail, setSubmittedEmail] = useState('');
  const [resending, setResending] = useState(false);
  const [resendError, setResendError] = useState<string | null>(null);

  const handleResend = async () => {
    const target = submittedEmail.trim() || email.trim();
    if (!target || resending || !onResendConfirmation) return;
    setResending(true);
    setResendError(null);
    try {
      await onResendConfirmation(target);
    } catch (error) {
      setResendError(error instanceof Error ? error.message : 'Could not resend the confirmation email.');
    } finally {
      setResending(false);
    }
  };

  if (mode !== previousMode) {
    setPreviousMode(mode);
    if (mode) {
      setDisplayMode(mode);
      setIsClosing(false);
      setActiveMode(mode);
      setValidationError(null);
      setResendError(null);
      if (mode !== 'signup') setSubmittedEmail('');
    } else if (displayMode) {
      setIsClosing(true);
    }
  }

  useEffect(() => {
    if (mode || !displayMode || !isClosing || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setTimeout(() => {
      setDisplayMode(null);
      setIsClosing(false);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [displayMode, isClosing, mode]);

  useEffect(() => {
    if (!displayMode) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [displayMode, onClose]);

  if (!displayMode || (isClosing && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) return null;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const email = String(formData.get('email') ?? '').trim();
    const password = String(formData.get('password') ?? '');
    const confirmation = String(formData.get('password-confirmation') ?? '');
    if (activeMode === 'reset' && password !== confirmation) {
      setValidationError('The passwords do not match.');
      return;
    }
    setValidationError(null);
    if (activeMode === 'signup') setSubmittedEmail(email);
    else setSubmittedEmail('');
    onSubmit(activeMode, email, password);
  };

  const isCredentialMode = activeMode === 'login' || activeMode === 'signup';
  const showEmail = activeMode !== 'reset';
  const showPassword = activeMode === 'login' || activeMode === 'signup' || activeMode === 'reset';

  return (
    <div
      className={`no-print fixed inset-0 z-50 flex items-center justify-center bg-[#0B3B2E]/65 px-4 py-6 backdrop-blur-sm ${
        isClosing ? 'animate-modal-backdrop-out' : 'animate-modal-backdrop-in'
      }`}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        className={`surface-card relative w-full max-w-md rounded-3xl p-6 shadow-2xl max-h-[calc(100dvh-3rem)] overflow-y-auto overscroll-contain sm:p-8 ${
          isClosing ? 'animate-modal-card-out' : 'animate-modal-card-in'
        }`}
      >
        <button
          type="button"
          onClick={onClose}
          className="pill-interactive absolute right-4 top-4 rounded-full p-2 text-slate-500 hover:bg-slate-100 hover:text-[#13221C]"
          aria-label="Close sign in dialog"
        >
          <X className="h-5 w-5" />
        </button>

        <div key={activeMode} className="mb-6 animate-fade-up">
          <div className="font-body text-xs font-semibold uppercase tracking-widest text-[#0B3B2E]">
            ZyroBill account
          </div>
          <h2 id="auth-modal-title" className="mt-2 font-display text-3xl font-medium text-[#13221C]">
            {activeMode === 'login'
              ? 'Welcome back'
              : activeMode === 'signup'
                ? 'Create your account'
                : activeMode === 'forgot'
                  ? 'Reset your password'
                  : 'Choose a new password'}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            {activeMode === 'login'
              ? 'Sign in to continue to your ZyroBill workspace.'
              : activeMode === 'signup'
                ? 'Get ready to manage your work with ZyroBill.'
                : activeMode === 'forgot'
                  ? 'We’ll email you a secure link to choose a new password.'
                  : 'Choose a new password for your ZyroBill account.'}
          </p>
        </div>

        {isCredentialMode && <div className="mb-6 grid grid-cols-2 rounded-xl bg-[#E6F2EC] p-1">
          {(['login', 'signup'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => {
                setActiveMode(tab);
                setValidationError(null);
                onClearFeedback();
              }}
              disabled={loading}
              className={`btn-press rounded-lg px-3 py-2 text-sm font-semibold capitalize transition-colors ${
                activeMode === tab ? 'bg-[#CFE5DA] text-[#0B3B2E] shadow-sm' : 'text-slate-600 hover:text-[#13221C]'
              }`}
              aria-pressed={activeMode === tab}
            >
              {tab === 'login' ? 'Log in' : 'Sign up'}
            </button>
          ))}
        </div>}

        <form onSubmit={handleSubmit} className="space-y-4">
          {showEmail && (
            <label className="block">
              <span className="td-label">Email address</span>
              <input
                type="email"
                name="email"
                autoComplete="email"
                required
                value={successMessage && activeMode === 'signup' ? submittedEmail : email}
                readOnly={Boolean(successMessage && activeMode === 'signup')}
                onChange={(event) => setEmail(event.target.value)}
                className="td-input"
                placeholder="you@studio.in"
              />
            </label>
          )}
          {showPassword && (
            <label className="block">
              <span className="td-label">{activeMode === 'reset' ? 'New password' : 'Password'}</span>
              <input
                type="password"
                name="password"
                autoComplete={activeMode === 'login' ? 'current-password' : 'new-password'}
                minLength={activeMode === 'login' ? undefined : 8}
                required
                className="td-input"
                placeholder="At least 8 characters"
              />
            </label>
          )}
          {activeMode === 'reset' && (
            <label className="block">
              <span className="td-label">Confirm new password</span>
              <input
                type="password"
                name="password-confirmation"
                autoComplete="new-password"
                minLength={8}
                required
                className="td-input"
                placeholder="Re-enter your new password"
              />
            </label>
          )}

          {(validationError || error || configurationError) && (
            <p role="alert" className="rounded-xl border border-[#0F4C3A]/25 bg-[#E6F2EC] px-3.5 py-3 text-sm text-[#0B3B2E]">
              {validationError || error || configurationError}
            </p>
          )}
          {successMessage && (
            <p role="status" className="rounded-xl border border-[#CFE5DA]/30 bg-[#CFE5DA] px-3.5 py-3 text-sm text-[#0B3B2E]">
              {successMessage}
            </p>
          )}
          {activeMode === 'signup' && successMessage && onResendConfirmation && (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => void handleResend()}
                disabled={resending || !(submittedEmail.trim() || email.trim())}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#0F4C3A]/25 bg-white px-5 py-2.5 text-sm font-semibold text-[#0F4C3A] hover:bg-[#E6F2EC] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {resending ? 'Sending…' : 'Resend confirmation email'}
              </button>
              {resendError && (
                <p role="alert" className="rounded-xl border border-[#0F4C3A]/25 bg-[#E6F2EC] px-3.5 py-3 text-sm text-[#0B3B2E]">
                  {resendError}
                </p>
              )}
            </div>
          )}
          {pendingAuthAction && (
            <p role="alert" className="rounded-xl border border-[#0F4C3A]/25 bg-[#E6F2EC] px-3.5 py-3 text-sm text-[#0B3B2E]">
              Sign in to ZyroBill to
              {pendingAuthAction.type === 'save_invoice'
                ? ' save your invoice draft'
                : pendingAuthAction.type === 'print_pdf'
                  ? ' download your invoice PDF'
                  : pendingAuthAction.type === 'export_csv'
                    ? ' export your CA CSV'
                    : pendingAuthAction.type === 'save_lead'
                      ? ' save your lead'
                      : ' delete your lead'}
              .
            </p>
          )}

          <button
            type="submit"
            disabled={loading || Boolean(configurationError)}
            className="btn-press inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#0F4C3A] px-5 py-3 text-base font-semibold text-white hover:bg-[#093327] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading && <LoaderCircle className="h-4 w-4 animate-spin" />}
            {loading
              ? activeMode === 'login'
                ? 'Signing in…'
                : activeMode === 'signup'
                  ? 'Creating account…'
                  : activeMode === 'forgot'
                    ? 'Sending reset link…'
                    : 'Updating password…'
              : activeMode === 'login'
                ? 'Log in'
                : activeMode === 'signup'
                  ? 'Create account'
                  : activeMode === 'forgot'
                    ? 'Send reset link'
                    : 'Update password'}
          </button>
        </form>

        {activeMode === 'login' && (
          <button
            type="button"
            onClick={() => {
              setActiveMode('forgot');
              onClearFeedback();
            }}
            className="mt-4 block w-full text-center text-sm font-semibold text-[#0B3B2E] hover:text-[#093327]"
          >
            Forgot password?
          </button>
        )}
        {activeMode === 'forgot' && (
          <button
            type="button"
            onClick={() => {
              setActiveMode('login');
              onClearFeedback();
            }}
            className="mt-4 block w-full text-center text-sm font-semibold text-[#0B3B2E] hover:text-[#093327]"
          >
            Back to log in
          </button>
        )}

        <p className="mt-5 text-center text-xs leading-relaxed text-slate-500">
          {activeMode === 'signup'
            ? 'Use a valid email address. You may need to confirm it before signing in.'
            : activeMode === 'reset'
              ? 'Your password will update securely through Supabase.'
              : activeMode === 'forgot'
                ? 'If an account exists for that address, Supabase will send a reset email.'
                : 'Your ZyroBill account keeps your access in sync across sessions.'}
        </p>
      </section>
    </div>
  );
}
