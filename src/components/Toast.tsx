import { CheckCircle2, Info, Sparkles, X } from 'lucide-react';

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'info' | 'tax' | 'amber';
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
      className={`no-print fixed bottom-6 left-1/2 z-50 flex max-w-[92vw] items-center gap-2.5 rounded-full border px-4 py-2.5 text-xs sm:text-[13px] font-medium shadow-2xl animate-toast-pop ${
        isAmber
          ? 'bg-[#FFFBEB] text-[#92400E] border-[#B45309]/30 shadow-amber-900/15'
          : isTax
            ? 'bg-[#0B131E] text-[#F6F5F0] border-[#16A34A]/40 shadow-slate-900/30'
            : 'bg-[#0B131E] text-[#F6F5F0] border-white/10 shadow-slate-900/30'
      }`}
    >
      {toast.tone === 'success' && <CheckCircle2 className="h-4 w-4 text-[#16A34A] shrink-0" />}
      {toast.tone === 'tax' && <Sparkles className="h-4 w-4 text-[#4ADE80] shrink-0" />}
      {toast.tone === 'amber' && <Sparkles className="h-4 w-4 text-[#B45309] shrink-0" />}
      {toast.tone === 'info' && <Info className="h-4 w-4 text-slate-300 shrink-0" />}
      <span className="truncate">{toast.text}</span>
      <button
        type="button"
        onClick={onDismiss}
        className={`ml-1 rounded-full p-0.5 transition-colors cursor-pointer ${
          isAmber ? 'text-[#92400E]/70 hover:bg-[#B45309]/10' : 'text-slate-400 hover:bg-white/10 hover:text-white'
        }`}
        aria-label="Dismiss notification"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
