import { useState } from 'react';
import { Copy, Mail, Timer } from 'lucide-react';

interface UpgradeModalProps {
  onClose: () => void;
  userEmail: string | null;
  onSubmit: (plan: 'monthly' | 'yearly') => void;
  loading: boolean;
  error: string | null;
}

export function UpgradeModal({
  onClose,
  userEmail,
  onSubmit: _onSubmit,
  loading,
  error: _error,
}: UpgradeModalProps) {
  const [billingPeriod, setBillingPeriod] = useState<'monthly' | 'yearly'>('monthly');
  const [copied, setCopied] = useState(false);

  const price = billingPeriod === 'monthly' ? '₹199' : '₹1,999';
  const periodLabel = billingPeriod === 'monthly' ? 'month' : 'year';

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#0B3B2E]/65 px-4 py-6 backdrop-blur-sm"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="upgrade-modal-title"
        className="surface-card relative w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-3xl p-6 shadow-2xl sm:p-8"
      >
        <button
          type="button"
          onClick={onClose}
          className="pill-interactive absolute right-4 top-4 rounded-full p-2 text-slate-500 hover:bg-slate-100 hover:text-[#13221C]"
          aria-label="Close upgrade dialog"
        >
          <span className="text-sm font-body font-semibold">x</span>
        </button>

        <div className="mb-6 animate-fade-up">
          <div className="font-body text-xs font-medium uppercase tracking-widest text-[#0B3B2E]">
            Upgrade to Pro
          </div>
          <h2 id="upgrade-modal-title" className="mt-2 font-display text-3xl font-bold tracking-tight text-[#13221C]">
            Pay via UPI &amp; Activate Pro
          </h2>
          <p className="mt-2 text-sm leading-relaxed font-normal text-slate-600">
            Complete your UPI payment and send us proof to activate Pro manually within 2-4 hours.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
          {/* Left column: Payment card */}
          <div className="space-y-5">
            <div className="border border-[#C8D6CE] rounded-2xl p-4">
              <div className="flex items-center justify-between mb-3">
                {(['monthly', 'yearly'] as const).map((period) => (
                  <button
                    key={period}
                    type="button"
                    onClick={() => setBillingPeriod(period)}
                    aria-pressed={billingPeriod === period}
                    className={`flex-1 py-2 rounded-lg text-sm font-display font-semibold transition-colors ${
                      billingPeriod === period
                        ? 'bg-[#0F4C3A] text-white shadow-sm'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {period === 'monthly' ? 'Monthly' : 'Yearly'}
                  </button>
                ))}
              </div>
              <div className="flex items-baseline gap-x-2">
                <span className="font-finance-semibold text-3xl font-semibold text-[#13221C]">{price}</span>
                <span className="text-sm text-slate-500">/{periodLabel}</span>
              </div>
              <div className="mt-3 rounded-lg border border-[#F4F7F6] bg-[#E6F2EC] p-3">
                <div className="flex items-start gap-2">
                  <Timer className="h-4 w-4 mt-0.5 shrink-0 text-[#0B3B2E]" />
                  <p className="text-sm text-[#0B3B2E] leading-relaxed">
                    <span className="font-body font-medium">Exact amount required:</span> <span className="font-finance-medium">{price}</span> ({periodLabel}). Static UPI QR
                    apps cannot enforce a minimum in-app — please pay exactly <span className="font-finance-medium">{price}</span> so we can match
                    your payment manually.
                  </p>
                </div>
              </div>
            </div>

            <div className="border border-[#C8D6CE] rounded-2xl p-4">
              <div className="font-body text-xs font-medium uppercase tracking-widest text-[#0B3B2E]">
                UPI Payment Details
              </div>
              <div className="mt-4 flex items-center gap-2 rounded-lg border border-[#C8D6CE] bg-white p-3">
                <img
                  src="/upi-qr.jpeg"
                  alt="UPI QR"
                  className="h-52 w-52 object-contain rounded-xl bg-white p-3 border"
                  onError={(event) => {
                    (event.target as HTMLImageElement).src = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="%230F4C3A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><path d="M9 9h3a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1z"/><path d="M12 17H9v-6h6v6z"/></svg>'
                  }}
                />
              </div>
            </div>
          </div>

          {/* Right column: Activation card */}
          <div className="space-y-5">
            <div className="mt-3 rounded-lg border border-[#CFE5DA] bg-[#E6F2EC] p-3">
              <div className="flex items-start gap-2">
                <Timer className="h-4 w-4 mt-0.5 shrink-0 text-[#0B3B2E]" />
                <p className="text-sm text-[#0B3B2E]">
                  Pro activates manually within <strong>2-4 hours</strong> after we verify your payment screenshot.
                </p>
              </div>
            </div>

            <div className="border border-[#C8D6CE] rounded-2xl p-4">
              <div className="font-body text-xs font-medium uppercase tracking-widest text-[#0B3B2E]">
                How to activate
              </div>
              <ol className="list-decimal list-inside space-y-2 text-sm font-normal text-slate-600 mt-2">
                <li>Scan the QR code above using any UPI app.</li>
                <li>Take a screenshot showing the UTR/Transaction ID.</li>
                <li>Email it with your registered ZyroBill email to <strong>zyrobillsupport@gmail.com</strong>.</li>
              </ol>
            </div>

            <div className="mt-auto flex flex-col gap-2">
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  if (!userEmail) return;
                  const planLabel = billingPeriod === 'monthly' ? 'Monthly ₹199' : 'Yearly ₹1,999';
                  const subject = encodeURIComponent(
                    `ZyroBill Pro Upgrade Proof - ${planLabel}`
                  );
                  const body = encodeURIComponent(
                    `Hello ZyroBill team,\n\nI have completed the UPI payment for the ZyroBill Pro plan.\n\nRegistered email: ${userEmail}\nPlan: Pro (${billingPeriod === 'monthly' ? 'Monthly' : 'Yearly'})\nExact amount paid: ${price}\nBilling cycle: ${billingPeriod}\n\nPlease find the screenshot with UTR/Transaction ID attached.\n\nThank you.`
                  );
                  window.location.href = `mailto:zyrobillsupport@gmail.com?subject=${subject}&body=${body}`;
                }}
                disabled={loading || !userEmail}
                className={`btn-press inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#0F4C3A] px-5 py-3 text-base font-display font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60 ${
                  loading ? 'opacity-80' : 'hover:bg-[#093327]'
                }`}
              >
                {loading ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-transparent" /> : <Mail className="h-4 w-4" />}
                {loading ? 'Sending…' : 'Send Payment Proof'}
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  navigator.clipboard.writeText('zyrobillsupport@gmail.com').then(() => {
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  });
                }}
                className={`btn-press inline-flex items-center gap-2 rounded-full border border-[#C8D6CE] bg-white px-4 py-2.5 text-sm font-display font-semibold text-slate-700 hover:bg-[#F4F7F6] disabled:opacity-60 ${copied ? 'bg-[#E6F2EC] text-[#0F4C3A] border-[#0F4C3A]' : ''}`}
              >
                {copied ? (
                  <span className="flex items-center gap-2">
                    <Mail className="h-4 w-4 text-[#0F4C3A]" />
                    Copied!
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    <Copy className="h-4 w-4" />
                    Copy zyrobillsupport@gmail.com
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
