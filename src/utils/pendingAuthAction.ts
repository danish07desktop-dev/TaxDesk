export type PendingAuthActionType =
  | 'save_invoice'
  | 'print_pdf'
  | 'export_csv'
  | 'save_lead'
  | 'delete_lead';

export interface PendingAuthAction {
  type: PendingAuthActionType;
  payload?: unknown;
  timestamp: number;
}

const STORAGE_KEY = 'zyrobill_pending_auth_action_v1';
const EXPIRY_MS = 15 * 60 * 1000; // 15 minutes

export function setPendingAuthAction(action: PendingAuthAction): void {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(action));
  } catch {
    // sessionStorage unavailable; ignore
  }
}

export function getPendingAuthAction(): PendingAuthAction | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PendingAuthAction;
    if (!parsed || typeof parsed.type !== 'string') return null;
    if (Date.now() - parsed.timestamp > EXPIRY_MS) {
      clearPendingAuthAction();
      return null;
    }
    return parsed;
  } catch {
    clearPendingAuthAction();
    return null;
  }
}

export function clearPendingAuthAction(): void {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // sessionStorage unavailable; ignore
  }
}
