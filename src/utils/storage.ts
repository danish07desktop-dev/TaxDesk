import type { InvoiceData, SavedDraftSummary, SenderDetails } from '../types/invoice';

const STORAGE_KEYS = {
  CURRENT_INVOICE: 'taxdesk_current_invoice_v1',
  SENDER_PROFILE: 'taxdesk_sender_profile_v1',
  DRAFTS: 'taxdesk_saved_drafts_v1',
};

function canUseStorage(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

export function loadCurrentInvoice(): InvoiceData | null {
  if (!canUseStorage()) return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.CURRENT_INVOICE);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as InvoiceData;
    if (!parsed || typeof parsed !== 'object' || !parsed.sender || !parsed.client || !Array.isArray(parsed.items)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveCurrentInvoice(invoice: InvoiceData): boolean {
  if (!canUseStorage()) return false;
  try {
    window.localStorage.setItem(STORAGE_KEYS.CURRENT_INVOICE, JSON.stringify(invoice));
    window.localStorage.setItem(STORAGE_KEYS.SENDER_PROFILE, JSON.stringify(invoice.sender));
    return true;
  } catch {
    return false;
  }
}

export function loadSenderProfile(): SenderDetails | null {
  if (!canUseStorage()) return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.SENDER_PROFILE);
    if (!raw) return null;
    return JSON.parse(raw) as SenderDetails;
  } catch {
    return null;
  }
}

export function loadSavedDrafts(): SavedDraftSummary[] {
  if (!canUseStorage()) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.DRAFTS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveDraftsList(drafts: SavedDraftSummary[]): boolean {
  if (!canUseStorage()) return false;
  try {
    window.localStorage.setItem(STORAGE_KEYS.DRAFTS, JSON.stringify(drafts.slice(0, 15)));
    return true;
  } catch {
    return false;
  }
}
