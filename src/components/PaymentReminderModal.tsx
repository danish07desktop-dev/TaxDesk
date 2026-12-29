import { useEffect, useMemo, useRef, useState } from 'react';
import { Copy, Mail, MessageCircle, X } from 'lucide-react';
import type { SavedDraftSummary } from '../types/invoice';
import {
  buildEmailReminderUrl,
  buildPaymentReminderMessage,
  buildWhatsAppReminderUrl,
  getDefaultReminderTemplate,
  PAYMENT_REMINDER_TEMPLATES,
  type PaymentReminderTemplate,
} from '../utils/paymentReminders';
import { formatCurrency } from '../utils/formatters';

interface PaymentReminderModalProps {
  entry: SavedDraftSummary;
  onClose: () => void;
  onRecordReminder: (entry: SavedDraftSummary) => void;
  onNotify: (text: string, tone?: 'success' | 'info' | 'tax' | 'amber') => void;
}

export function PaymentReminderModal({
  entry,
  onClose,
  onRecordReminder,
  onNotify,
}: PaymentReminderModalProps) {
  const [template, setTemplate] = useState<PaymentReminderTemplate>(() =>
    getDefaultReminderTemplate(entry.status)
  );
  const [copyError, setCopyError] = useState<string | null>(null);
  const [actionTaken, setActionTaken] = useState(false);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const message = useMemo(
    () => buildPaymentReminderMessage(entry, template),
    [entry, template],
  );
  const whatsappUrl = useMemo(
    () => buildWhatsAppReminderUrl(entry, message),
    [entry, message],
  );
  const emailUrl = useMemo(
    () => buildEmailReminderUrl(entry, message),
    [entry, message],
  );
  const balanceDue = Math.max(0, entry.netPayable - entry.amountPaid);

  useEffect(() => {
    setTemplate(getDefaultReminderTemplate(entry.status));
    setCopyError(null);
    setActionTaken(false);
  }, [entry.id, entry.status]);

  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeButtonRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      previousFocus?.focus();
    };
  }, [onClose]);

  const recordAndClose = (action: 'WhatsApp' | 'email') => {
    if (actionTaken) return;
    setActionTaken(true);
    onRecordReminder(entry);
    onNotify(`Reminder prepared for ${entry.clientLabel} via ${action}.`, 'success');
    window.setTimeout(onClose, 120);
  };

  const handleCopy = async () => {
    if (actionTaken) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(message);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = message;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        let copied = false;
        try {
          textarea.select();
          copied = document.execCommand('copy');
        } finally {
          textarea.remove();
        }
        if (!copied) throw new Error('Clipboard access is unavailable.');
      }
      setActionTaken(true);
      onRecordReminder(entry);
      onNotify('Payment reminder copied to clipboard.', 'success');
      onClose();
    } catch {
      setCopyError('Could not copy the message. You can select and copy the text above.');
    }
  };

  return (
    <div className="no-print fixed inset-0 z-[70] flex items-center justify-center bg-[#0B3B2E]/45 p-4 backdrop-blur-xs">
      <button
        type="button"
        className="absolute inset-0 cursor-default"
        onClick={onClose}
        aria-label="Close payment reminder"
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="payment-reminder-title"
        className="relative z-10 w-full max-w-xl animate-fade-up rounded-2xl border border-[#C8D6CE] bg-white p-5 shadow-2xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="payment-reminder-title" className="font-editorial text-xl font-semibold text-[#13221C]">
              Send Payment Reminder
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {entry.invoiceNumber} · Balance due {formatCurrency(balanceDue, entry.currency)}
            </p>
          </div>
          <button
            type="button"
            ref={closeButtonRef}
            onClick={onClose}
            className="rounded-full border border-[#C8D6CE] p-2 text-[#0F4C3A] hover:bg-[#E6F2EC]"
            aria-label="Close payment reminder"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5">
          <label htmlFor="reminder-template" className="td-label">Message template</label>
          <select
            id="reminder-template"
            value={template}
            onChange={(event) => {
              setTemplate(event.target.value as PaymentReminderTemplate);
              setCopyError(null);
            }}
            className="td-input"
          >
            {PAYMENT_REMINDER_TEMPLATES.map((item) => (
              <option key={item.id} value={item.id}>{item.label}</option>
            ))}
          </select>
        </div>

        <label htmlFor="reminder-message" className="td-label mt-4">Preview</label>
        <textarea
          id="reminder-message"
          rows={7}
          value={message}
          readOnly
          className="td-input resize-y"
        />
        {copyError && (
          <p role="alert" className="mt-2 text-sm font-medium text-[#0F4C3A]">{copyError}</p>
        )}
        {!entry.data.client.email.trim() && (
          <p className="mt-2 text-sm text-slate-600">
            No client email is saved; Open Email will open a draft with the message ready to paste.
          </p>
        )}
        {!entry.data.client.phone.trim() && (
          <p className="mt-1 text-sm text-slate-600">
            Add a client phone with country code for a direct WhatsApp recipient.
          </p>
        )}

        <div className="mt-5 grid gap-2 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => void handleCopy()}
            disabled={actionTaken}
            className="btn-press inline-flex items-center justify-center gap-2 rounded-lg bg-[#0F4C3A] px-3 py-2.5 text-sm font-semibold text-white hover:bg-[#093327] disabled:opacity-50"
          >
            <Copy className="h-4 w-4" />
            Copy Message
          </button>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => recordAndClose('WhatsApp')}
            className="btn-press inline-flex items-center justify-center gap-2 rounded-lg border border-[#0F4C3A]/25 bg-white px-3 py-2.5 text-sm font-semibold text-[#0F4C3A] hover:bg-[#E6F2EC]"
          >
            <MessageCircle className="h-4 w-4" />
            Open WhatsApp
          </a>
          <a
            href={emailUrl}
            onClick={() => recordAndClose('email')}
            className="btn-press inline-flex items-center justify-center gap-2 rounded-lg border border-[#0F4C3A]/25 bg-white px-3 py-2.5 text-sm font-semibold text-[#0F4C3A] hover:bg-[#E6F2EC]"
          >
            <Mail className="h-4 w-4" />
            Open Email
          </a>
        </div>
      </section>
    </div>
  );
}
