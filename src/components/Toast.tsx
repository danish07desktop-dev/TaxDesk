import { CheckCircle2, Info, Sparkles, X } from 'lucide-react';

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'info' | 'tax' | 'amber';
  isExiting?: boolean;
}

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export function Toast({ toast, onDismiss }: ToastProps) {
  if (!toast) return null;

  const isAmber = toast.tone === 'amber';
  const isTax = toast.tone === 'tax';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`no-print fixed bottom-6 left-1/2 z-50 flex max-w-[92vw] items-center gap-2.5 rounded-full border px-4 py-2.5 text-xs sm:text-[13px] font-medium shadow-2xl ${
        toast.isExiting ? 'animate-toast-exit' : 'animate-toast-pop'
      } ${
        isAmber
          ? 'bg-[#E6F2EC] text-[#0B3B2E] border-[#0F4C3A]/30 shadow-amber-900/15'
          : isTax
            ? 'bg-[#0B3B2E] text-[#FFFFFF] border-[#CFE5DA]/40 shadow-slate-900/30'
            : 'bg-[#0B3B2E] text-[#FFFFFF] border-white/10 shadow-slate-900/30'
      }`}
    >
      {toast.tone === 'success' && <CheckCircle2 className="h-4 w-4 text-[#CFE5DA] shrink-0" />}
      {toast.tone === 'tax' && <Sparkles className="h-4 w-4 text-[#D6ECE1] shrink-0" />}
      {toast.tone === 'amber' && <Sparkles className="h-4 w-4 text-[#0F4C3A] shrink-0" />}
      {toast.tone === 'info' && <Info className="h-4 w-4 text-[#D6ECE1] shrink-0" />}
      <span className="truncate">{toast.text}</span>
      <button
        type="button"
        onClick={onDismiss}
        className={`pill-interactive ml-1 rounded-full p-0.5 transition-colors cursor-pointer ${
          isAmber ? 'text-[#0B3B2E]/70 hover:bg-[#0F4C3A]/10' : 'text-[#D6ECE1] hover:bg-white/10 hover:text-white'
        }`}
        aria-label="Dismiss notification"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
