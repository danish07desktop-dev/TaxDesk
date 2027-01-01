import { useState } from 'react';
import { BarChart3, BookOpen, Calculator, Crown, Download, FileText, LoaderCircle, LogOut, Menu, Plus, UserRound, X } from 'lucide-react';
import type { AuthMode } from './AuthModal';
import type { UserPlan } from '../types/auth';
import type { AppRoute } from '../types/invoice';

interface NavbarProps {
  route: AppRoute;
  onNavigate: (route: AppRoute) => void;
  onDownloadPdf: () => void;
  onOpenAuth: (mode: AuthMode) => void;
  userEmail: string | null;
  userPlan: UserPlan | null;
  planIsActive: boolean;
  planValidUntil?: string | null;
  profileLoading: boolean;
  profileError: string | null;
  authReady: boolean;
  authLoading: boolean;
  onSignOut: () => void;
}

const NAV_ITEMS: Array<{ route: AppRoute; label: string; icon: typeof FileText }> = [
  { route: '/cashflow', label: 'Cashflow', icon: BarChart3 },
  { route: '/invoices', label: 'Invoice Studio', icon: FileText },
  { route: '/rate-calculator', label: 'Rate Lab', icon: Calculator },
  { route: '/guides', label: 'Guides', icon: BookOpen },
  { route: '/leads', label: 'Leads CRM', icon: Plus },
  { route: '/pricing', label: 'Pricing', icon: Crown },
];

type PlanBadgeTone = 'active' | 'expired' | 'free' | 'loading' | 'unavailable';

function formatPlanDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'unknown date';
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

function PlanBadge({
  plan,
  planIsActive,
  planValidUntil,
  loading,
  error,
  dark,
}: {
  plan: UserPlan | null;
  planIsActive: boolean;
  planValidUntil?: string | null;
  loading: boolean;
  error: string | null;
  dark: boolean;
}) {
  let label: string;
  let tone: PlanBadgeTone;
  if (loading) {
    label = 'Loading';
    tone = 'loading';
  } else if (!plan) {
    label = 'Unavailable';
    tone = 'unavailable';
  } else if (plan === 'free') {
    label = 'Free';
    tone = 'free';
  } else if (planIsActive) {
    label = plan === 'business' ? 'Business' : 'Pro';
    tone = 'active';
  } else {
    label = 'Expired';
    tone = 'expired';
  }

  const expiryText = planValidUntil && plan !== 'free'
    ? ` — ${planIsActive ? 'valid until' : 'expired on'} ${formatPlanDate(planValidUntil)}`
    : '';

  const colorClass = dark
    ? tone === 'expired'
      ? 'bg-amber-400/20 text-amber-200'
      : tone === 'free'
        ? 'bg-white/10 text-[#D6ECE1]'
        : tone === 'unavailable'
          ? 'bg-[#0F4C3A]/25 text-[#D6ECE1]'
          : 'bg-[#CFE5DA]/20 text-[#D6ECE1]'
    : tone === 'expired'
      ? 'bg-amber-50 text-amber-800 border border-amber-200'
      : tone === 'free'
        ? 'bg-info-bg text-info-text'
        : 'bg-[#E6F2EC] text-[#0B3B2E]';

  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 font-display text-[13px] font-bold uppercase tracking-wider ${colorClass}`}
      title={error ?? `Current plan: ${label}${expiryText}`}
      aria-label={`Current plan: ${label}${expiryText}`}
    >
      {label}
    </span>
  );
}

export function Navbar({
  route,
  onNavigate,
  onDownloadPdf,
  onOpenAuth,
  userEmail,
  userPlan,
  planIsActive,
  planValidUntil,
  profileLoading,
  profileError,
  authReady,
  authLoading,
  onSignOut,
}: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isDarkHero = route === '/';

  const handleNav = (target: AppRoute) => {
    setMobileMenuOpen(false);
    onNavigate(target);
  };

  return (
    <header
      className={`no-print sticky top-0 z-40 transition-colors duration-200 ${
        isDarkHero
          ? 'bg-[#0F4C3A]/92 text-white border-b border-white/10 backdrop-blur-md'
          : 'bg-sage-band/95 text-[#13221C] border-b border-[#C8D6CE] backdrop-blur-md'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand Wordmark */}
        <button
          type="button"
          id="nav-brand-home"
          onClick={() => handleNav('/')}
          className="btn-press flex items-center gap-2.5 text-left group cursor-pointer"
          aria-label="ZyroBill Home"
        >
          <div
            className={`flex h-9 w-9 items-center justify-center rounded-xl transition-transform group-hover:scale-[1.03] ${
              isDarkHero
                ? 'bg-white/10 border border-white/15'
                : 'bg-[#0B3B2E] shadow-sm'
            }`}
          >
            <img src="/zyrobill-icon.svg" alt="" className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="leading-none">
            <div className="flex items-baseline gap-1.5">
              <span className="font-display text-[1.35rem] font-semibold tracking-tight">
                ZyroBill
              </span>
              <span
                className={`rounded-full px-1.5 py-0.5 font-body text-[9.5px] font-semibold tracking-wider ${
                  isDarkHero
                    ? 'bg-[#CFE5DA]/20 text-[#D6ECE1] border border-[#CFE5DA]/30'
                    : 'bg-[#CFE5DA] text-[#0B3B2E] border border-[#0F4C3A]/20'
                }`}
              >
                IN
              </span>
            </div>
          </div>
        </button>

        {/* Desktop Nav Pill */}
        <nav
          className={`hidden lg:flex items-center gap-0.5 rounded-full p-1 border ${
            isDarkHero
              ? 'bg-white/10 border-white/15'
                : 'bg-[#FFFFFF]/90 border-[#C8D6CE] shadow-xs'
          }`}
          aria-label="Primary navigation"
        >
          {NAV_ITEMS.map((item) => {
            const active = route === item.route;
            const Icon = item.icon;
            return (
              <button
                key={item.route}
                type="button"
                id={`nav-${item.route.replace('/', '')}`}
                onClick={() => handleNav(item.route)}
                className={`btn-press flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[15px] font-semibold cursor-pointer ${
                  active
                    ? isDarkHero
                      ? 'bg-[#0F4C3A] text-white shadow-sm'
                      : 'bg-[#0F4C3A] text-white shadow-sm'
                    : isDarkHero
                      ? 'text-white/90 hover:text-white hover:bg-white/10'
                      : 'text-slate-600 hover:text-[#13221C] hover:bg-slate-900/[0.04]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Right CTA */}
        <div className="flex items-center gap-2">
          {authReady && (
            <div className="hidden items-center gap-2 lg:flex">
              {userEmail ? (
                <details className="group relative">
                  <summary
                    className={`pill-interactive flex cursor-pointer list-none items-center gap-2 rounded-full px-2 py-2 xl:px-3 ${
                      isDarkHero ? 'hover:bg-white/10' : 'hover:bg-slate-900/5'
                    }`}
                    title={userEmail}
                  >
                    <UserRound className={`h-4 w-4 shrink-0 ${isDarkHero ? 'text-[#D6ECE1]' : 'text-slate-700'}`} />
                    <span className={`hidden max-w-[150px] truncate text-sm font-medium xl:inline ${isDarkHero ? 'text-[#D6ECE1]' : 'text-slate-700'}`}>
                      {userEmail}
                    </span>
                      <PlanBadge plan={userPlan} planIsActive={planIsActive} planValidUntil={planValidUntil} loading={profileLoading} error={profileError} dark={isDarkHero} />
                  </summary>
                  <div className={`absolute right-0 top-full z-50 mt-2 w-72 rounded-2xl border p-4 shadow-xl ${
                    isDarkHero ? 'border-white/10 bg-[#0B3B2E] text-white' : 'border-[#C8D6CE] bg-white text-[#13221C]'
                  }`}>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold" title={userEmail}>{userEmail}</p>
                      <div className="mt-3 flex items-center justify-between gap-3">
                        <span className="text-sm text-slate-500">Current plan</span>
                    <PlanBadge plan={userPlan} planIsActive={planIsActive} planValidUntil={planValidUntil} loading={profileLoading} error={profileError} dark={isDarkHero} />
                      </div>
                      {planValidUntil && userPlan && userPlan !== 'free' && (
                        <p className="mt-1 text-xs text-slate-500">
                          {planIsActive ? 'Valid until' : 'Expired on'} {formatPlanDate(planValidUntil)}
                        </p>
                      )}
                      {profileError && <p className="mt-3 text-xs leading-relaxed text-[#0F4C3A]">{profileError}</p>}
                    </div>
                    <button
                      type="button"
                      onClick={onSignOut}
                      disabled={authLoading}
                      className="btn-press mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#0F4C3A] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
                    >
                      {authLoading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />}
                      Sign out
                    </button>
                  </div>
                </details>
              ) : (
                <button
                  type="button"
                  onClick={() => onOpenAuth('login')}
                  className={`btn-press rounded-full border px-3 py-2 text-sm font-semibold transition-colors ${
                    isDarkHero
                      ? 'border-[#0F4C3A]/20 bg-white text-[#0F4C3A] hover:bg-[#E6F2EC]'
                      : 'border-[#0F4C3A]/20 bg-white text-[#0F4C3A] hover:bg-[#E6F2EC]'
                  }`}
                >
                  Log in
                </button>
              )}
            </div>
          )}
          {route === '/invoices' ? (
            <button
              type="button"
              id="nav-download-pdf"
              onClick={onDownloadPdf}
              className="btn-press hidden sm:inline-flex items-center gap-2 rounded-full bg-[#0F4C3A] px-4 py-2 text-[15px] font-semibold text-white shadow-sm hover:bg-[#093327] cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Download PDF
            </button>
          ) : (
            <button
              type="button"
              id="nav-open-studio"
              onClick={() => handleNav('/invoices')}
              className={`btn-press hidden sm:inline-flex items-center gap-2 rounded-full px-4 py-2 text-[15px] font-semibold shadow-sm cursor-pointer ${
                isDarkHero
                  ? 'border border-[#0F4C3A]/20 bg-[#FFFFFF] text-[#0F4C3A] shadow-black/10 hover:bg-[#E6F2EC]'
                  : 'bg-[#0F4C3A] text-white hover:bg-[#093327]'
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              Open Studio
            </button>
          )}

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className={`lg:hidden rounded-lg p-2 cursor-pointer ${
              isDarkHero ? 'text-white hover:bg-white/10' : 'text-[#13221C] hover:bg-slate-900/5'
            }`}
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div
          className={`lg:hidden border-t px-4 py-3 space-y-1 animate-fade-in ${
            isDarkHero
              ? 'bg-[#0B3B2E] border-white/10'
              : 'bg-[#FFFFFF] border-[#C8D6CE]'
          }`}
        >
          <button
            type="button"
            onClick={() => handleNav('/')}
            className={`w-full text-left rounded-lg px-3 py-2 text-sm font-semibold ${
              route === '/'
                ? isDarkHero
                  ? 'bg-[#0F4C3A] text-white'
                  : 'bg-[#CFE5DA] text-[#0B3B2E]'
                : isDarkHero
                  ? 'text-[#D6ECE1]'
                  : 'text-slate-700'
            }`}
          >
            Home
          </button>
          {NAV_ITEMS.map((item) => {
            const active = route === item.route;
            const Icon = item.icon;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => handleNav(item.route)}
                className={`w-full flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold ${
                  active
                    ? isDarkHero
                        ? 'bg-[#0F4C3A] text-white'
                      : 'bg-[#0F4C3A] text-white'
                    : isDarkHero
                      ? 'text-[#D6ECE1]'
                      : 'text-slate-700'
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
          <div className="mt-2 border-t border-[#C8D6CE] pt-3">
            {authReady && userEmail ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <span className={`block truncate px-3 text-sm font-medium ${isDarkHero ? 'text-[#D6ECE1]' : 'text-slate-700'}`}>
                      {userEmail}
                    </span>
                    <div className="mt-1 px-3">
                        <PlanBadge plan={userPlan} planIsActive={planIsActive} planValidUntil={planValidUntil} loading={profileLoading} error={profileError} dark={isDarkHero} />
                        {planValidUntil && userPlan && userPlan !== 'free' && (
                          <p className="mt-1 text-xs text-slate-500">
                            {planIsActive ? 'Valid until' : 'Expired on'} {formatPlanDate(planValidUntil)}
                          </p>
                        )}
                      </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onSignOut();
                    }}
                    disabled={authLoading}
                    className="btn-press inline-flex shrink-0 items-center gap-2 rounded-full bg-[#0F4C3A] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
                  >
                    {authLoading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />}
                    Sign out
                  </button>
                </div>
                {profileError && <p className="px-3 text-xs leading-relaxed text-[#0F4C3A]">{profileError}</p>}
              </div>
            ) : authReady ? (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenAuth('login');
                  }}
                  className={`btn-press rounded-full border px-3 py-2.5 text-sm font-semibold ${
                    isDarkHero
                      ? 'border-[#0F4C3A]/20 bg-white text-[#0F4C3A] hover:bg-[#E6F2EC]'
                      : 'border-[#0F4C3A]/20 bg-white text-[#0F4C3A] hover:bg-[#E6F2EC]'
                  }`}
                >
                  Log in
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenAuth('signup');
                  }}
                  className="btn-press rounded-full bg-[#0F4C3A] px-3 py-2.5 text-sm font-semibold text-white"
                >
                  Sign up
                </button>
              </div>
            ) : (
              <p className="px-3 py-2.5 text-sm text-slate-500">Checking account…</p>
            )}
          </div>
          {route === '/invoices' && (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onDownloadPdf();
              }}
              className="btn-press mt-2 w-full flex items-center justify-center gap-2 rounded-full bg-[#0F4C3A] py-2.5 text-sm font-semibold text-white"
            >
              <Download className="h-4 w-4" />
              Download PDF
            </button>
          )}
        </div>
      )}
    </header>
  );
}
