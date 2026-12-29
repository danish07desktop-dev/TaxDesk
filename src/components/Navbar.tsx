import { useState } from 'react';
import { BookOpen, Calculator, Crown, Download, FileText, Menu, X } from 'lucide-react';
import type { AuthMode } from './AuthModal';
import type { AppRoute } from '../types/invoice';

interface NavbarProps {
  route: AppRoute;
  onNavigate: (route: AppRoute) => void;
  onDownloadPdf: () => void;
  onOpenAuth: (mode: AuthMode) => void;
}

const NAV_ITEMS: Array<{ route: AppRoute; label: string; icon: typeof FileText }> = [
  { route: '/invoices', label: 'Invoice Studio', icon: FileText },
  { route: '/rate-calculator', label: 'Rate Lab', icon: Calculator },
  { route: '/guides', label: 'Guides', icon: BookOpen },
  { route: '/pricing', label: 'Pricing', icon: Crown },
];

export function Navbar({ route, onNavigate, onDownloadPdf, onOpenAuth }: NavbarProps) {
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
          ? 'bg-[#0B131E]/92 text-white border-b border-white/10 backdrop-blur-md'
          : 'bg-[#F6F5F0]/92 text-[#0B131E] border-b border-slate-900/[0.08] backdrop-blur-md'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand Wordmark */}
        <button
          type="button"
          id="nav-brand-home"
          onClick={() => handleNav('/')}
          className="flex items-center gap-2.5 text-left group cursor-pointer"
          aria-label="TaxDesk Home"
        >
          <div
            className={`flex h-9 w-9 items-center justify-center rounded-xl transition-transform group-hover:scale-[1.03] ${
              isDarkHero
                ? 'bg-white/10 border border-white/15'
                : 'bg-[#0B131E] shadow-sm'
            }`}
          >
            <svg viewBox="0 0 32 32" className="h-5 w-5" aria-hidden="true">
              <path d="M8 9.5h16v3.2h-6.3V23h-3.4V12.7H8V9.5z" fill="#F6F5F0" />
              <circle cx="22.5" cy="21.5" r="2.6" fill="#16A34A" />
            </svg>
          </div>
          <div className="leading-none">
            <div className="flex items-baseline gap-1.5">
              <span className="font-editorial text-[1.35rem] font-semibold tracking-tight">
                TaxDesk
              </span>
              <span
                className={`rounded-full px-1.5 py-0.5 font-ledger text-[9.5px] font-semibold tracking-wider ${
                  isDarkHero
                    ? 'bg-[#16A34A]/20 text-[#86EFAC] border border-[#16A34A]/30'
                    : 'bg-[#0F5132]/10 text-[#0F5132] border border-[#0F5132]/20'
                }`}
              >
                IN
              </span>
            </div>
          </div>
        </button>

        {/* Desktop Nav Pill */}
        <nav
          className={`hidden md:flex items-center gap-0.5 rounded-full p-1 border ${
            isDarkHero
              ? 'bg-white/[0.06] border-white/10'
              : 'bg-white/80 border-slate-900/[0.08] shadow-xs'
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
                      ? 'bg-white text-[#0B131E] shadow-sm'
                      : 'bg-[#0F5132] text-white shadow-sm'
                    : isDarkHero
                      ? 'text-slate-300 hover:text-white hover:bg-white/[0.08]'
                      : 'text-slate-600 hover:text-[#0B131E] hover:bg-slate-900/[0.04]'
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
          <button
            type="button"
            onClick={() => onOpenAuth('login')}
            className={`hidden xl:inline-flex rounded-full px-3 py-2 text-sm font-semibold transition-colors ${
              isDarkHero ? 'text-slate-200 hover:bg-white/10' : 'text-slate-700 hover:bg-slate-900/5'
            }`}
          >
            Log in
          </button>
          {route === '/invoices' ? (
            <button
              type="button"
              id="nav-download-pdf"
              onClick={onDownloadPdf}
              className="btn-press hidden sm:inline-flex items-center gap-2 rounded-full bg-[#0F5132] px-4 py-2 text-[15px] font-semibold text-white shadow-sm hover:bg-[#0B3F27] cursor-pointer"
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
                  ? 'bg-[#16A34A] text-white hover:bg-[#15803D]'
                  : 'bg-[#0F5132] text-white hover:bg-[#0B3F27]'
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
            className={`md:hidden rounded-lg p-2 cursor-pointer ${
              isDarkHero ? 'text-white hover:bg-white/10' : 'text-[#0B131E] hover:bg-slate-900/5'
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
          className={`md:hidden border-t px-4 py-3 space-y-1 animate-fade-in ${
            isDarkHero
              ? 'bg-[#0B131E] border-white/10'
              : 'bg-[#F6F5F0] border-slate-900/[0.08]'
          }`}
        >
          <button
            type="button"
            onClick={() => handleNav('/')}
            className={`w-full text-left rounded-lg px-3 py-2 text-sm font-semibold ${
              route === '/'
                ? isDarkHero
                  ? 'bg-white/10 text-white'
                  : 'bg-white text-[#0F5132]'
                : isDarkHero
                  ? 'text-slate-300'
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
                      ? 'bg-[#16A34A]/20 text-[#86EFAC]'
                      : 'bg-[#0F5132] text-white'
                    : isDarkHero
                      ? 'text-slate-300'
                      : 'text-slate-700'
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
          <div className="mt-2 grid grid-cols-2 gap-2 border-t border-slate-900/10 pt-3">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenAuth('login');
              }}
              className={`rounded-full border px-3 py-2.5 text-sm font-semibold ${
                isDarkHero ? 'border-white/20 text-white' : 'border-slate-900/15 text-[#0B131E]'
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
              className="rounded-full bg-[#0F5132] px-3 py-2.5 text-sm font-semibold text-white"
            >
              Sign up
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onDownloadPdf();
            }}
            className="mt-2 w-full flex items-center justify-center gap-2 rounded-full bg-[#0F5132] py-2.5 text-sm font-semibold text-white"
          >
            <Download className="h-4 w-4" />
            Download PDF
          </button>
        </div>
      )}
    </header>
  );
}
