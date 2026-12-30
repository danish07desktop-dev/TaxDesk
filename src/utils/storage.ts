import type { InvoiceData, SavedDraftSummary, SenderDetails } from '../types/invoice';
import { getEffectiveInvoiceStatus, isInvoiceStatus, normalizeInvoicePaymentFields } from './invoicePayments';
import { calculateInvoiceTotals } from './taxCalculations';

const STORAGE_KEYS = {
  CURRENT_INVOICE: 'zyrobill_current_invoice_v1',
  SENDER_PROFILE: 'zyrobill_sender_profile_v1',
  DRAFTS: 'zyrobill_saved_drafts_v1',
  // Legacy keys for backward-compatible reads
  LEGACY_CURRENT_INVOICE: 'taxdesk_current_invoice_v1',
  LEGACY_SENDER_PROFILE: 'taxdesk_sender_profile_v1',
  LEGACY_DRAFTS: 'taxdesk_saved_drafts_v1',
} as const;

export interface LegacyWorkspaceData {
  currentInvoice: InvoiceData | null;
  senderProfile: SenderDetails | null;
  drafts: SavedDraftSummary[];
  hasData: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseInvoice(value: unknown): InvoiceData {
  if (
    !isRecord(value)
    || typeof value.id !== 'string'
    || !isRecord(value.sender)
    || !isRecord(value.client)
    || !isRecord(value.meta)
    || !Array.isArray(value.items)
    || !isRecord(value.tds)
  ) {
    throw new Error('A browser-saved invoice has an invalid format.');
  }
  const invoice = normalizeInvoicePaymentFields(value as unknown as InvoiceData);
  return {
    ...invoice,
    dueDate: invoice.dueDate || invoice.meta.dueDate,
  };
}

function parseSenderProfile(value: unknown): SenderDetails {
  if (!isRecord(value) || typeof value.businessName !== 'string') {
    throw new Error('The browser-saved sender profile has an invalid format.');
  }
  return value as unknown as SenderDetails;
}

function parseDraft(value: unknown): SavedDraftSummary {
  if (
    !isRecord(value)
    || typeof value.id !== 'string'
    || typeof value.invoiceNumber !== 'string'
    || typeof value.clientLabel !== 'string'
    || typeof value.netPayable !== 'number'
    || typeof value.currency !== 'string'
    || typeof value.updatedAt !== 'string'
  ) {
    throw new Error('A browser-saved draft has an invalid format.');
  }

  const data = parseInvoice(value.data);
  const totals = calculateInvoiceTotals(data);
  const amountPaid = typeof value.amountPaid === 'number' && Number.isFinite(value.amountPaid)
    ? Math.max(0, value.amountPaid)
    : data.amountPaid;
  const advanceReceived = typeof value.advanceReceived === 'number' && Number.isFinite(value.advanceReceived)
    ? Math.max(0, value.advanceReceived)
    : data.advanceReceived;
  const dueDate = typeof value.dueDate === 'string' ? value.dueDate : data.dueDate;
  const savedStatus = isInvoiceStatus(value.status) ? value.status : data.status;
  const reminderCount = typeof value.reminderCount === 'number' && Number.isFinite(value.reminderCount)
    ? Math.max(0, Math.floor(value.reminderCount))
    : data.reminderCount;
  const lastRemindedAt = typeof value.lastRemindedAt === 'string'
    ? value.lastRemindedAt
    : data.lastRemindedAt;
  const status = getEffectiveInvoiceStatus(
    { status: savedStatus, amountPaid, dueDate },
    typeof value.netPayable === 'number' ? value.netPayable : totals.netPayable
  );
  const normalizedData = normalizeInvoicePaymentFields({
    ...data,
    status,
    amountPaid,
    dueDate,
    reminderCount,
    ...(lastRemindedAt ? { lastRemindedAt } : {}),
    ...(typeof value.paidAt === 'string' ? { paidAt: value.paidAt } : {}),
  });
  return {
    ...value,
    status: normalizedData.status,
    amountPaid: normalizedData.amountPaid,
    advanceReceived,
    dueDate: normalizedData.dueDate,
    ...(normalizedData.paidAt ? { paidAt: normalizedData.paidAt } : {}),
    ...(normalizedData.lastRemindedAt ? { lastRemindedAt: normalizedData.lastRemindedAt } : {}),
    reminderCount: normalizedData.reminderCount,
    data: normalizedData,
  } as SavedDraftSummary;
}

export function readLegacyWorkspace(): LegacyWorkspaceData {
  let storage: Storage;
  try {
    storage = window.localStorage;
    storage.getItem(STORAGE_KEYS.CURRENT_INVOICE);
  } catch (error) {
    throw new Error(
      `Browser storage is unavailable: ${error instanceof Error ? error.message : String(error)}`
    );
  }

  try {
    // Try new zyrobill_ keys first, fall back to legacy taxdesk_ keys
    let currentRaw = storage.getItem(STORAGE_KEYS.CURRENT_INVOICE);
    if (!currentRaw) {
      currentRaw = storage.getItem(STORAGE_KEYS.LEGACY_CURRENT_INVOICE);
    }
    let senderRaw = storage.getItem(STORAGE_KEYS.SENDER_PROFILE);
    if (!senderRaw) {
      senderRaw = storage.getItem(STORAGE_KEYS.LEGACY_SENDER_PROFILE);
    }
    let draftsRaw = storage.getItem(STORAGE_KEYS.DRAFTS);
    if (!draftsRaw) {
      draftsRaw = storage.getItem(STORAGE_KEYS.LEGACY_DRAFTS);
    }
    const currentInvoice = currentRaw ? parseInvoice(JSON.parse(currentRaw)) : null;
    const senderProfile = senderRaw ? parseSenderProfile(JSON.parse(senderRaw)) : null;
    let drafts: SavedDraftSummary[] = [];

    if (draftsRaw) {
      const parsedDrafts: unknown = JSON.parse(draftsRaw);
      if (!Array.isArray(parsedDrafts)) {
        throw new Error('The browser-saved draft list has an invalid format.');
      }
      drafts = parsedDrafts.map(parseDraft);
    }

    return {
      currentInvoice,
      senderProfile,
      drafts,
      hasData: Boolean(currentInvoice || senderProfile || drafts.length > 0),
    };
  } catch (error) {
    if (error instanceof Error && error.message.includes('invalid format')) throw error;
    if (error instanceof SyntaxError) {
      throw new Error(`Could not parse browser-saved workspace data (invalid JSON): ${error.message}`);
    }
    throw new Error(
      `Could not read browser-saved workspace data: ${error instanceof Error ? error.message : String(error)}`
    );
  }
}

export function clearLegacyWorkspace(): void {
  try {
    const storage = window.localStorage;
    storage.removeItem(STORAGE_KEYS.CURRENT_INVOICE);
    storage.removeItem(STORAGE_KEYS.SENDER_PROFILE);
    storage.removeItem(STORAGE_KEYS.DRAFTS);
    storage.removeItem(STORAGE_KEYS.LEGACY_CURRENT_INVOICE);
    storage.removeItem(STORAGE_KEYS.LEGACY_SENDER_PROFILE);
    storage.removeItem(STORAGE_KEYS.LEGACY_DRAFTS);
  } catch {
    throw new Error('Imported data is saved, but old browser copies could not be removed.');
  }
}
