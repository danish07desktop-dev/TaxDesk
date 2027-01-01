import { Crown, X } from 'lucide-react';

interface ProFeatureModalProps {
  feature: string;
  onClose: () => void;
  onViewPlans: () => void;
}

export function ProFeatureModal({ feature, onClose, onViewPlans }: ProFeatureModalProps) {
  return (
    <div className="no-print fixed inset-0 z-[80] flex items-center justify-center bg-[#0B3B2E]/45 p-4 backdrop-blur-xs">
      <button
        type="button"
        className="absolute inset-0 cursor-default"
        onClick={onClose}
        aria-label="Close Pro feature notice"
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="pro-feature-title"
        className="relative z-10 w-full max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain animate-fade-up rounded-2xl border border-[#C8D6CE] bg-white p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E6F2EC] text-[#0F4C3A]">
              <Crown className="h-5 w-5" />
            </span>
            <div>
              <h2 id="pro-feature-title" className="font-display text-xl font-semibold text-[#13221C]">
                ZyroBill Pro feature
              </h2>
              <p className="mt-1 text-sm font-semibold text-[#0F4C3A]">{feature}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-[#C8D6CE] p-2 text-[#0F4C3A] hover:bg-[#E6F2EC]"
            aria-label="Close Pro feature notice"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-4 text-sm leading-relaxed text-slate-600">
          Pro includes watermark removal, unlimited invoices and leads, and email support. Payment is arranged separately via UPI and activated after verification. Review plans to upgrade.
        </p>
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-[#0F4C3A]/25 bg-white px-4 py-2.5 text-sm font-semibold text-[#0F4C3A] hover:bg-[#E6F2EC]"
          >
            Not now
          </button>
          <button
            type="button"
            onClick={onViewPlans}
            className="btn-press rounded-full bg-[#0F4C3A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#093327]"
          >
            View plans
          </button>
        </div>
      </section>
    </div>
  );
}
