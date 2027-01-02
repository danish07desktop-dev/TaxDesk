import { lazy, startTransition, useCallback, useEffect, useMemo, useRef, useState, Suspense } from 'react';
import type { User } from '@supabase/supabase-js';
import { Footer } from './components/Footer';
import { AuthModal, type AuthMode } from './components/AuthModal';
import { HomePage } from './components/HomePage';
import { Navbar } from './components/Navbar';
import { ProFeatureModal } from './components/ProFeatureModal';
import { UpgradeModal } from './components/UpgradeModal';
import { Toast, type ToastMessage } from './components/Toast';
import { createBlankInvoice, createSampleInvoice } from './data/indiaTaxData';
import {
  createInvoiceDraft,
  deleteInvoiceDraft,
  listInvoiceDrafts,
  readCurrentInvoice,
  readRateCalculation,
  saveCurrentInvoice,
  saveRateCalculation,
  updateInvoiceDraft,
} from './lib/database';
import { getSupabaseClient, getSupabaseConfigurationError, loadUserProfile } from './lib/supabase';
import type { UserProfile } from './types/auth';
import type { Lead } from './types/leads';
import type {
  AppRoute,
  InvoiceData,
  RateCalculatorInputs,
  SavedDraftSummary,
  TaxMode,
} from './types/invoice';
import { buildWhatsAppMessage, incrementInvoiceNumber } from './utils/formatters';
import { getEffectiveInvoiceStatus, normalizeInvoicePaymentFields, todayIsoDate } from './utils/invoicePayments';
import { resolveAmountPaid } from './utils/paymentBalance';
import { createNextRecurringInvoice } from './utils/recurringInvoices';
import { usePlan } from './hooks/usePlan';
import { clearLegacyWorkspace, readLegacyWorkspace, type LegacyWorkspaceData } from './utils/storage';
import { calculateInvoiceTotals, determineTaxMode } from './utils/taxCalculations';
import { clearPendingAuthAction, getPendingAuthAction, setPendingAuthAction, type PendingAuthAction } from './utils/pendingAuthAction';
import { ErrorBoundary } from './components/ErrorBoundary';

const VALID_ROUTES: AppRoute[] = [
  '/',
  '/invoices',
  '/cashflow',
  '/rate-calculator',
  '/guides',
  '/pricing',
  '/leads',
  '/contact',
  '/privacy',
  '/privacy-policy',
  '/terms',
  '/terms-of-service',
  '/reset-password',
];

type WorkspaceStatus = 'loading' | 'ready' | 'error' | 'import-pending';
const FREE_INVOICE_LIMIT = 5;

const InvoiceStudio = lazy(() => import('./components/InvoiceStudio').then((module) => ({ default: module.InvoiceStudio })));
const CashflowWorkspace = lazy(() => import('./components/CashflowWorkspace').then((module) => ({ default: module.CashflowWorkspace })));
const RateCalculator = lazy(() => import('./components/RateCalculator').then((module) => ({ default: module.RateCalculator })));
const GuidesPage = lazy(() => import('./components/GuidesPage').then((module) => ({ default: module.GuidesPage })));
const PricingPage = lazy(() => import('./components/PricingPage').then((module) => ({ default: module.PricingPage })));
const PrivacyPage = lazy(() => import('./components/PrivacyPage').then((module) => ({ default: module.PrivacyPage })));
const TermsPage = lazy(() => import('./components/TermsPage').then((module) => ({ default: module.TermsPage })));
const ContactPage = lazy(() => import('./components/ContactPage').then((module) => ({ default: module.ContactPage })));
const LeadsPage = lazy(() => import('./components/LeadsPage').then((module) => ({ default: module.LeadsPage })));

function RouteFallback() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <p className="text-sm text-slate-600">Loading…</p>
    </div>
  );
}

const DEFAULT_RATE_INPUTS: RateCalculatorInputs = {
  desiredTakeHome: 150000,
  billableHoursPerMonth: 100,
  monthlyExpenses: 18000,
  taxBufferPercent: 20,
  tdsPercent: 10,
  hoursPerDay: 6,
};

interface LoadedWorkspace {
  invoice: InvoiceData | null;
  drafts: SavedDraftSummary[];
  rateInputs: RateCalculatorInputs | null;
}

interface GuestWorkspaceSnapshot {
  invoice: InvoiceData;
  drafts: SavedDraftSummary[];
  rateInputs: RateCalculatorInputs;
  invoiceChanged: boolean;
  draftsChanged: boolean;
  rateInputsChanged: boolean;
}

interface PendingWorkspaceImport {
  ownerId: string;
  cloud: LoadedWorkspace;
  legacy: LegacyWorkspaceData | null;
  legacyError: string | null;
  guest: GuestWorkspaceSnapshot | null;
  importId: string;
}

function createDraftSummary(invoice: InvoiceData, id: string): SavedDraftSummary {
  const normalizedInvoice = normalizeInvoicePaymentFields(invoice);
  const totals = calculateInvoiceTotals(normalizedInvoice);
  const status = getEffectiveInvoiceStatus(normalizedInvoice, totals.netPayable);
  const data = { ...normalizedInvoice, status };
  return {
    id,
    invoiceNumber: normalizedInvoice.meta.invoiceNumber || 'Untitled',
    clientLabel: normalizedInvoice.client.company || normalizedInvoice.client.name || 'No client name',
    status,
    amountPaid: normalizedInvoice.amountPaid,
    dueDate: normalizedInvoice.dueDate,
    ...(normalizedInvoice.paidAt ? { paidAt: normalizedInvoice.paidAt } : {}),
    ...(normalizedInvoice.lastRemindedAt ? { lastRemindedAt: normalizedInvoice.lastRemindedAt } : {}),
    reminderCount: normalizedInvoice.reminderCount,
    netPayable: totals.netPayable,
    currency: normalizedInvoice.meta.currency,
    updatedAt: new Date().toISOString(),
    data: JSON.parse(JSON.stringify(data)) as InvoiceData,
  };
}

function isFreePlanLimitError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const err = error as Error & { code?: string; details?: string };
  if (err.code === 'P0001') return true;
  if (err.message.includes('Free plan limit reached')) return true;
  if (typeof err.details === 'string' && err.details.includes('Free plan limit reached')) return true;
  return false;
}

function isLikelyNetworkError(message: string | null): boolean {
  if (!message) return false;
  return /fetch failed|network|failed to fetch|timed out|timeout|econn|socket|offline/i.test(message);
}

function normalizeRoutePath(pathname: string): string {
  if (pathname === '/') return '/';
  const trimmed = pathname.replace(/\/+$/, '');
  return trimmed.length > 0 ? trimmed : '/';
}

function replaceRoutePath(nextPath: string) {
  window.history.replaceState({}, '', nextPath + window.location.search + window.location.hash);
}

function readInitialRoute(): AppRoute {
  if (typeof window === 'undefined') return '/';
  const pathname = window.location.pathname;
  const normalizedPath = normalizeRoutePath(pathname);

  if (normalizedPath === '/refund-policy' || normalizedPath === '/refund') {
    replaceRoutePath('/terms');
    return '/terms';
  }

  const path = normalizedPath as AppRoute;
  if (VALID_ROUTES.includes(path)) {
    if (path !== pathname) {
      replaceRoutePath(path);
    }
    return path;
  }
  return '/';
}

export function App() {
  const [route, setRoute] = useState<AppRoute>(() => readInitialRoute());
  const [invoice, setInvoice] = useState<InvoiceData>(() => createBlankInvoice());
  const [drafts, setDrafts] = useState<SavedDraftSummary[]>([]);
  const [rateInputs, setRateInputs] = useState<RateCalculatorInputs>(DEFAULT_RATE_INPUTS);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [authMode, setAuthMode] = useState<AuthMode | null>(() =>
    readInitialRoute() === '/reset-password' ? 'reset' : null
  );
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [profileState, setProfileState] = useState<{
    userId: string;
    profile: UserProfile | null;
    error: string | null;
  } | null>(null);
  const [profileRetry, setProfileRetry] = useState(0);
  const [authReady, setAuthReady] = useState(() => getSupabaseClient() === null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSuccessMessage, setAuthSuccessMessage] = useState<string | null>(null);
  const [workspaceStatus, setWorkspaceStatus] = useState<WorkspaceStatus>('loading');
  const [workspaceOwnerId, setWorkspaceOwnerId] = useState<string | null>(null);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [workspaceRetry, setWorkspaceRetry] = useState(0);
  const [pendingImport, setPendingImport] = useState<PendingWorkspaceImport | null>(null);
  const [importLoading, setImportLoading] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [hasSavedInvoice, setHasSavedInvoice] = useState(false);
  const [invoiceDirty, setInvoiceDirty] = useState(false);
  const [invoiceSaveStatus, setInvoiceSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [invoiceSaveError, setInvoiceSaveError] = useState<string | null>(null);
  const [invoiceSaveRetry, setInvoiceSaveRetry] = useState(0);
  const [draftSaving, setDraftSaving] = useState(false);
  const [rateInputsDirty, setRateInputsDirty] = useState(false);
  const [rateSaveStatus, setRateSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [rateSaveError, setRateSaveError] = useState<string | null>(null);
  const [rateSaveRetry, setRateSaveRetry] = useState(0);
  const [hasSavedRateInputs, setHasSavedRateInputs] = useState(false);
  const [hasWorkspaceChanges, setHasWorkspaceChanges] = useState(false);
  const [planLimitReached, setPlanLimitReached] = useState(false);
  const [proFeatureNotice, setProFeatureNotice] = useState<string | null>(null);
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const [upgradeLoading, setUpgradeLoading] = useState(false);
  const [upgradeError, setUpgradeError] = useState<string | null>(null);
  const closeAuthModal = useCallback(() => setAuthMode(null), []);
  const toastTimerRef = useRef<number | null>(null);
  const toastExitTimerRef = useRef<number | null>(null);
  const lastTaxModeRef = useRef<TaxMode>(determineTaxMode(invoice));
  const guestWorkspaceEditedRef = useRef(false);
  const guestInvoiceChangedRef = useRef(false);
  const guestDraftsChangedRef = useRef(false);
  const guestRateInputsChangedRef = useRef(false);
  const invoiceSaveQueueRef = useRef<Promise<void>>(Promise.resolve());
  const rateSaveQueueRef = useRef<Promise<void>>(Promise.resolve());
  const draftPaymentUpdatesRef = useRef(new Set<string>());
  const reminderUpdatesRef = useRef(new Set<string>());
  const invoiceSaveSequenceRef = useRef(0);
  const rateSaveSequenceRef = useRef(0);
  const workspaceSnapshotRef = useRef({ invoice, drafts, rateInputs });
  const invoiceDirtyRef = useRef(invoiceDirty);
  const rateInputsDirtyRef = useRef(rateInputsDirty);
  const invoiceRef = useRef(invoice);
  const rateInputsRef = useRef(rateInputs);
  const invoiceRevisionRef = useRef(0);
  const rateInputsRevisionRef = useRef(0);
  const invoiceSaveTimerRef = useRef<number | null>(null);
  const rateSaveTimerRef = useRef<number | null>(null);
  const workspaceOwnerIdRef = useRef(workspaceOwnerId);

  const [pendingAuthAction, setPendingAuthActionState] = useState<PendingAuthAction | null>(null);
  const pendingExecutedRef = useRef(false);
  const [cloudNoticeDismissed, setCloudNoticeDismissed] = useState(false);
  const [sessionExpired, setSessionExpired] = useState(false);
  const signOutIntentRef = useRef(false);

  const totals = useMemo(() => calculateInvoiceTotals(invoice), [invoice]);
  const supabase = useMemo(() => getSupabaseClient(), []);
  const supabaseConfigurationError = getSupabaseConfigurationError();
  const authUserId = authUser?.id ?? null;
  const authUserIdRef = useRef<string | null>(authUserId);
  const currentProfile = authUserId && profileState?.userId === authUserId ? profileState.profile : null;
  const profileLoading = Boolean(authUserId && profileState?.userId !== authUserId);
  const profileError = authUserId && profileState?.userId === authUserId ? profileState.error : null;
  const { isProActive } = usePlan(currentProfile ?? null);
  const unlimitedPlan = isProActive;
  const savedInvoiceCount = drafts.length + Number(hasSavedInvoice);
  const atFreePlanLimit = !unlimitedPlan && savedInvoiceCount >= FREE_INVOICE_LIMIT;

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    if (toastExitTimerRef.current !== null) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setToast(null);
      return;
    }

    setToast((current) => current ? { ...current, isExiting: true } : null);
    toastExitTimerRef.current = window.setTimeout(() => {
      toastExitTimerRef.current = null;
      setToast(null);
    }, 180);
  }, []);

  const notify = useCallback(
    (text: string, tone: ToastMessage['tone'] = 'success') => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
      if (toastExitTimerRef.current !== null) {
        window.clearTimeout(toastExitTimerRef.current);
        toastExitTimerRef.current = null;
      }

      setToast({ id: Date.now(), text, tone, isExiting: false });
      toastTimerRef.current = window.setTimeout(dismissToast, 3400);
    },
    [dismissToast]
  );

  const navigate = useCallback((target: AppRoute) => {
    setRoute(target);
    if (typeof window !== 'undefined' && window.location.pathname !== target) {
      window.history.pushState({}, '', target);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openAuthModal = useCallback((mode: AuthMode) => {
    setAuthError(null);
    setAuthSuccessMessage(null);
    setAuthMode(mode);
  }, []);

  const requireAuth = useCallback(
    (actionType: PendingAuthAction['type'], payload?: unknown): boolean => {
      if (authUserId) return true;
      pendingExecutedRef.current = false;
      setPendingAuthAction({ type: actionType, payload, timestamp: Date.now() });
      setPendingAuthActionState({ type: actionType, payload, timestamp: Date.now() });
      openAuthModal('login');
      return false;
    },
    [authUserId, openAuthModal]
  );

  const requireProFeature = useCallback((feature: string) => {
    setProFeatureNotice(feature);
  }, []);

  const handleOpenUpgrade = useCallback(() => {
    if (!authUserId) {
      openAuthModal('login');
      return;
    }
    setUpgradeModalOpen(true);
    setUpgradeError(null);
  }, [authUserId, openAuthModal]);

  const clearAuthFeedback = useCallback(() => {
    setAuthError(null);
    setAuthSuccessMessage(null);
  }, []);

  const updateInvoice = useCallback((updater: (previous: InvoiceData) => InvoiceData) => {
    setInvoice(updater);
    if (authUserId) {
      setInvoiceDirty(true);
      setInvoiceSaveStatus('idle');
      setInvoiceSaveError(null);
    } else {
      guestWorkspaceEditedRef.current = true;
      guestInvoiceChangedRef.current = true;
      setHasWorkspaceChanges(true);
    }
  }, [authUserId]);

  const persistPrimaryInvoicePayment = useCallback(async (
    invoiceKey: string,
    amountPaid: number,
    status: InvoiceData['status'],
    paidAt?: string,
  ) => {
    if (!authUserId || !hasSavedInvoice || invoiceDirty || invoice.id !== invoiceKey) {
      throw new Error('The saved invoice changed before its payment status could be updated.');
    }

    const updatedInvoice: InvoiceData = {
      ...invoice,
      amountPaid,
      status,
      paidAt,
      updatedAt: new Date().toISOString(),
    };
    setInvoiceSaveStatus('saving');
    const operation = invoiceSaveQueueRef.current.then(() => saveCurrentInvoice(authUserId, updatedInvoice));
    invoiceSaveQueueRef.current = operation.then(() => undefined, () => undefined);
    try {
      const saved = await operation;
      setInvoice(saved);
      setHasSavedInvoice(true);
      setInvoiceDirty(false);
      setInvoiceSaveStatus('saved');
      setInvoiceSaveError(null);
    } catch (error) {
      setInvoiceSaveStatus('idle');
      throw error;
    }
  }, [authUserId, hasSavedInvoice, invoice, invoiceDirty]);

  const updateRateInput = useCallback((field: keyof RateCalculatorInputs, value: number) => {
    setRateInputs((previous) => ({ ...previous, [field]: value }));
    if (authUserId) {
      setRateInputsDirty(true);
      setRateSaveStatus('idle');
      setRateSaveError(null);
    } else {
      guestWorkspaceEditedRef.current = true;
      guestRateInputsChangedRef.current = true;
      setHasWorkspaceChanges(true);
    }
  }, [authUserId]);

  const applyLoadedWorkspace = useCallback((ownerId: string | null, data: LoadedWorkspace) => {
    setInvoice(data.invoice ?? createBlankInvoice());
    setDrafts(data.drafts);
    setRateInputs(data.rateInputs ?? DEFAULT_RATE_INPUTS);
    setHasSavedInvoice(data.invoice !== null);
    setHasSavedRateInputs(data.rateInputs !== null);
    setInvoiceDirty(false);
    setInvoiceSaveStatus('idle');
    setInvoiceSaveError(null);
    setRateInputsDirty(false);
    setRateSaveStatus('idle');
    setRateSaveError(null);
    setHasWorkspaceChanges(false);
    setPlanLimitReached(false);
    guestWorkspaceEditedRef.current = false;
    guestInvoiceChangedRef.current = false;
    guestDraftsChangedRef.current = false;
    guestRateInputsChangedRef.current = false;
    setWorkspaceOwnerId(ownerId);
    setWorkspaceError(null);
    setPendingImport(null);
    setWorkspaceStatus('ready');
  }, []);

  const handleAuthSubmit = useCallback(async (mode: AuthMode, email: string, password: string) => {
    setAuthLoading(true);
    clearAuthFeedback();

    const client = getSupabaseClient();
    if (!client) {
      setAuthError(getSupabaseConfigurationError() ?? 'Supabase authentication is unavailable.');
      setAuthLoading(false);
      return;
    }

    try {
      if (mode === 'forgot') {
        const { error } = await client.auth.resetPasswordForEmail(email, {
          redirectTo: new URL('/reset-password', window.location.origin).toString(),
        });
        if (error) {
          setAuthError(error.message);
        } else {
          setAuthSuccessMessage('If an account exists for that email, a password reset link is on its way.');
        }
        return;
      }

      if (mode === 'reset') {
        const { error } = await client.auth.updateUser({ password });
        if (error) {
          setAuthError(error.message);
          return;
        }
        setAuthMode(null);
        navigate('/invoices');
        notify('Password updated successfully.', 'success');
        return;
      }

      if (mode === 'signup') {
        const { data, error } = await client.auth.signUp({ email, password });
        if (error) {
          setAuthError(error.message);
          return;
        }

        if (data.session) {
          setAuthUser(data.session.user);
          setAuthMode(null);
        } else {
          setAuthSuccessMessage('Check your email for a confirmation link, then return here to log in.');
        }
        return;
      }

      const { data, error } = await client.auth.signInWithPassword({ email, password });
      if (error) {
        setAuthError(error.message);
        return;
      }

      if (!data.session) {
        setAuthError('Sign in did not create a session. Please try again.');
        return;
      }

      setAuthUser(data.session.user);
      setAuthMode(null);
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Authentication failed. Please try again.');
    } finally {
      setAuthLoading(false);
    }
  }, [clearAuthFeedback, navigate, notify]);

  const handleResendConfirmation = useCallback(async (email: string) => {
    const client = getSupabaseClient();
    if (!client) {
      setAuthError(getSupabaseConfigurationError() ?? 'Supabase authentication is unavailable.');
      return;
    }

    const { error } = await client.auth.resend({ type: 'signup', email });
    if (error) {
      setAuthError(error.message);
    } else {
      setAuthSuccessMessage('Confirmation email sent. Check your inbox and spam folder.');
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    setAuthLoading(true);
    clearAuthFeedback();
    signOutIntentRef.current = false;

    if (draftSaving) {
      setAuthError('Wait for the draft operation to finish before signing out.');
      setAuthMode('login');
      setAuthLoading(false);
      return;
    }

    const client = getSupabaseClient();
    if (!client) {
      setAuthError(getSupabaseConfigurationError() ?? 'Supabase authentication is unavailable.');
      setAuthMode('login');
      setAuthLoading(false);
      return;
    }

    const cancelPendingSaves = () => {
      if (invoiceSaveTimerRef.current !== null) {
        window.clearTimeout(invoiceSaveTimerRef.current);
        invoiceSaveTimerRef.current = null;
      }
      if (rateSaveTimerRef.current !== null) {
        window.clearTimeout(rateSaveTimerRef.current);
        rateSaveTimerRef.current = null;
      }
      invoiceSaveSequenceRef.current += 1;
      rateSaveSequenceRef.current += 1;
    };

    const flushInvoiceForSignOut = async () => {
      if (!authUserId) return;
      await invoiceSaveQueueRef.current;
      let attempts = 0;
      while (invoiceDirtyRef.current) {
        if (attempts >= 5) throw new Error('Could not save your latest invoice before signing out.');
        const revision = invoiceRevisionRef.current;
        const snapshot = invoiceRef.current;
        const operation = invoiceSaveQueueRef.current.then(() => saveCurrentInvoice(authUserId, snapshot));
        invoiceSaveQueueRef.current = operation.then(() => undefined, () => undefined);
        await operation;
        attempts += 1;
        if (!invoiceDirtyRef.current) return;
        if (invoiceRevisionRef.current === revision && invoiceRef.current === snapshot) {
          setInvoiceDirty(false);
          setHasSavedInvoice(true);
          setInvoiceSaveStatus('saved');
          setInvoiceSaveError(null);
          return;
        }
      }
      if (invoiceDirtyRef.current) throw new Error('Could not save your latest invoice before signing out.');
    };

    const flushRateForSignOut = async () => {
      if (!authUserId) return;
      await rateSaveQueueRef.current;
      let attempts = 0;
      while (rateInputsDirtyRef.current) {
        if (attempts >= 5) throw new Error('Could not save your latest rate calculation before signing out.');
        const revision = rateInputsRevisionRef.current;
        const snapshot = rateInputsRef.current;
        const operation = rateSaveQueueRef.current.then(() => saveRateCalculation(authUserId, snapshot));
        rateSaveQueueRef.current = operation.then(() => undefined, () => undefined);
        await operation;
        attempts += 1;
        if (!rateInputsDirtyRef.current) return;
        if (rateInputsRevisionRef.current === revision && rateInputsRef.current === snapshot) {
          setRateInputsDirty(false);
          setHasSavedRateInputs(true);
          setRateSaveStatus('saved');
          setRateSaveError(null);
          return;
        }
      }
      if (rateInputsDirtyRef.current) throw new Error('Could not save your latest rate calculation before signing out.');
    };

    let activeSave: 'invoice' | 'rate' | null = null;
    try {
      if (authUserId) {
        cancelPendingSaves();
        activeSave = 'invoice';
        await flushInvoiceForSignOut();
        activeSave = 'rate';
        await flushRateForSignOut();
        activeSave = null;
        if (invoiceDirtyRef.current || rateInputsDirtyRef.current) {
          throw new Error('Your latest changes are still saving. Please wait a moment and try again.');
        }
      }

      signOutIntentRef.current = true;
      const { error } = await client.auth.signOut();
      if (error) {
        signOutIntentRef.current = false;
        setAuthError(error.message);
        setAuthMode('login');
        return;
      }

      try {
        clearLegacyWorkspace();
      } catch {
        // Ignore localStorage cleanup failures on sign-out
      }

      setAuthUser(null);
      setAuthMode(null);
    } catch (error) {
      signOutIntentRef.current = false;
      const message = error instanceof Error
        ? error.message
        : 'Could not save your workspace before signing out.';
      if (isFreePlanLimitError(error)) {
        setPlanLimitReached(true);
        if (activeSave === 'invoice') setInvoiceSaveStatus('idle');
        else if (activeSave === 'rate') setRateSaveStatus('error');
      } else if (activeSave === 'rate') {
        setRateSaveStatus('error');
        setRateSaveError(message);
      } else if (activeSave === 'invoice') {
        setInvoiceSaveStatus('error');
        setInvoiceSaveError(message);
      } else {
        if (invoiceDirtyRef.current) {
          setInvoiceSaveStatus('error');
          setInvoiceSaveError(message);
        }
        if (rateInputsDirtyRef.current) {
          setRateSaveStatus('error');
          setRateSaveError(message);
        }
      }
      setAuthError(message);
      setAuthMode('login');
    } finally {
      setAuthLoading(false);
    }
  }, [authUserId, clearAuthFeedback, draftSaving]);

  useEffect(() => {
    const handlePop = () => {
      const nextRoute = readInitialRoute();
      setRoute(nextRoute);
      if (nextRoute === '/reset-password') setAuthMode('reset');
    };
    window.addEventListener('popstate', handlePop);
    return () => window.removeEventListener('popstate', handlePop);
  }, []);

  useEffect(() => {
    if (!supabase) return;

    let active = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      setAuthUser(session?.user ?? null);
      setAuthReady(true);
      if (event === 'PASSWORD_RECOVERY') {
        setRoute('/reset-password');
        window.history.replaceState({}, '', '/reset-password');
        setAuthError(null);
        setAuthSuccessMessage(null);
        setAuthMode('reset');
      }
    });

    void supabase.auth.getSession().then(
      ({ data, error }) => {
        if (!active) return;
        if (error) {
          setAuthError(error.message);
        } else {
          setAuthUser(data.session?.user ?? null);
        }
        setAuthReady(true);
      },
      (error: unknown) => {
        if (!active) return;
        setAuthError(error instanceof Error ? error.message : 'Could not restore your sign-in session.');
        setAuthReady(true);
      }
    );

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [supabase]);

  useEffect(() => {
    authUserIdRef.current = authUserId;
  }, [authUserId]);

  useEffect(() => {
    workspaceSnapshotRef.current = { invoice, drafts, rateInputs };
  }, [drafts, invoice, rateInputs]);

  useEffect(() => {
    invoiceRef.current = invoice;
    rateInputsRef.current = rateInputs;
    invoiceDirtyRef.current = invoiceDirty;
    rateInputsDirtyRef.current = rateInputsDirty;
    workspaceOwnerIdRef.current = workspaceOwnerId;
  }, [invoice, rateInputs, invoiceDirty, rateInputsDirty, workspaceOwnerId]);

  useEffect(() => {
    invoiceRevisionRef.current += 1;
  }, [invoice]);

  useEffect(() => {
    rateInputsRevisionRef.current += 1;
  }, [rateInputs]);

  useEffect(() => {
    if (!authReady) return;
    let active = true;

    if (!authUserId) {
      const unsaved = invoiceDirtyRef.current || rateInputsDirtyRef.current || guestWorkspaceEditedRef.current;
      const hadOwner = workspaceOwnerIdRef.current !== null;

      if (unsaved) {
        if (hadOwner && !signOutIntentRef.current) {
          // Unexpected sign-out or session expiry: keep in-memory edits and
          // re-arm the guest import so a re-sign-in can recover them.
          guestWorkspaceEditedRef.current = true;
          guestInvoiceChangedRef.current = invoiceDirtyRef.current;
          guestRateInputsChangedRef.current = rateInputsDirtyRef.current;
          guestDraftsChangedRef.current = false;
          setSessionExpired(true);
        }
        startTransition(() => {
          setPendingImport(null);
          setImportError(null);
          setWorkspaceOwnerId(null);
          setWorkspaceStatus('ready');
        });
        return () => {
          active = false;
        };
      }

      signOutIntentRef.current = false;
      startTransition(() => {
        setSessionExpired(false);
        setWorkspaceError(null);
        setImportError(null);
        setPendingImport(null);
        applyLoadedWorkspace(null, { invoice: null, drafts: [], rateInputs: null });
      });
      return () => {
        active = false;
      };
    }

    const guestChanged = guestWorkspaceEditedRef.current;
    const guest = guestChanged
      ? {
          ...workspaceSnapshotRef.current,
          invoiceChanged: guestInvoiceChangedRef.current,
          draftsChanged: guestDraftsChangedRef.current,
          rateInputsChanged: guestRateInputsChangedRef.current,
        }
      : null;

    startTransition(() => {
      setSessionExpired(false);
      setWorkspaceError(null);
      setImportError(null);
      setPendingImport(null);
      setInvoiceDirty(false);
      setRateInputsDirty(false);
      setInvoiceSaveStatus('idle');
      setRateSaveStatus('idle');
      setWorkspaceOwnerId(authUserId);
      setWorkspaceStatus('loading');
    });

    void Promise.all([
      readCurrentInvoice(authUserId),
      listInvoiceDrafts(authUserId),
      readRateCalculation(authUserId),
    ])
      .then(([cloudInvoice, cloudDrafts, cloudRateInputs]) => {
        if (!active) return;
        const cloud: LoadedWorkspace = {
          invoice: cloudInvoice,
          drafts: cloudDrafts,
          rateInputs: cloudRateInputs,
        };
        let legacy: LegacyWorkspaceData | null = null;
        let legacyError: string | null = null;
        try {
          legacy = readLegacyWorkspace();
        } catch (error) {
          legacyError = error instanceof Error ? error.message : 'Could not read browser-saved workspace data.';
        }

        if (guest || legacy?.hasData || legacyError) {
          setPendingImport({
            ownerId: authUserId,
            cloud,
            legacy,
            legacyError,
            guest,
            importId: crypto.randomUUID(),
          });
          setWorkspaceStatus('import-pending');
          return;
        }

        applyLoadedWorkspace(authUserId, cloud);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setWorkspaceError(error instanceof Error ? error.message : 'Could not load your workspace.');
        setWorkspaceStatus('error');
      });

    return () => {
      active = false;
    };
  }, [applyLoadedWorkspace, authReady, authUserId, workspaceRetry]);

  useEffect(() => {
    if (!authUser) return;
    let active = true;
    let inFlight = false;

    const loadProfile = async () => {
      if (inFlight) return;
      inFlight = true;
      try {
        const result = await loadUserProfile(authUser.id, authUser.email ?? null);
        if (!active) return;
        if (result.status === 'loaded') {
          setProfileState({ userId: authUser.id, profile: result.profile, error: null });
          return;
        }
        setProfileState((previous) => {
          if (result.code === 'transient' && previous?.userId === authUser.id && previous.profile) {
            return { ...previous, error: result.message };
          }
          return { userId: authUser.id, profile: null, error: result.message };
        });
      } catch (error) {
        if (!active) return;
        const message = error instanceof Error ? error.message : 'Could not load your profile.';
        setProfileState((previous) => {
          if (previous?.userId === authUser.id && previous.profile) {
            return { ...previous, error: message };
          }
          return { userId: authUser.id, profile: null, error: message };
        });
      } finally {
        inFlight = false;
      }
    };

    void loadProfile();

    if (typeof window === 'undefined') return;

    const refresh = () => {
      void loadProfile();
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', handleVisibility);
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') refresh();
    }, 5 * 60 * 1000);

    return () => {
      active = false;
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.clearInterval(interval);
    };
  }, [authUser, profileRetry]);

  // Restore pending auth action after sign-in (handles page remounts/redirects)
  useEffect(() => {
    if (!authUserId || pendingExecutedRef.current) return;

    const pending = getPendingAuthAction();
    if (!pending) return;

    pendingExecutedRef.current = true;

    // Restore invoice state for invoice-related actions so form data isn't lost
    if (
      (pending.type === 'save_invoice' || pending.type === 'print_pdf') &&
      pending.payload &&
      typeof pending.payload === 'object' &&
      'meta' in pending.payload
    ) {
      startTransition(() => {
        setInvoice(pending.payload as InvoiceData);
        setInvoiceDirty(true);
        setInvoiceSaveStatus('idle');
        setInvoiceSaveError(null);
      });
    }

    startTransition(() => {
      setPendingAuthActionState(pending);
      notify('Signed in — restoring your pending action…', 'success');
    });

    // Clear sessionStorage intent; child components will execute via their own effects
    clearPendingAuthAction();
  }, [authUserId, notify]);

  useEffect(() => {
    if (
      !authUserId
      || workspaceOwnerId !== authUserId
      || workspaceStatus !== 'ready'
      || !invoiceDirty
      || profileLoading
    ) return;

    if (!hasSavedInvoice && !unlimitedPlan && savedInvoiceCount >= FREE_INVOICE_LIMIT) {
      startTransition(() => setPlanLimitReached(true));
      return;
    }

    const snapshot = invoice;
    const sequence = ++invoiceSaveSequenceRef.current;
    let active = true;
    startTransition(() => setInvoiceSaveStatus('saving'));
    const timer = window.setTimeout(() => {
      invoiceSaveTimerRef.current = null;
      const owner = authUserId;
      const operation = invoiceSaveQueueRef.current.then(async () => {
        if (authUserIdRef.current !== owner) return;
        await saveCurrentInvoice(owner, snapshot);
      });
      invoiceSaveQueueRef.current = operation.catch(() => undefined);
      void operation.then(
        () => {
          if (!active || invoiceSaveSequenceRef.current !== sequence) return;
          setHasSavedInvoice(true);
          setInvoiceDirty(false);
          setInvoiceSaveStatus('saved');
          setInvoiceSaveError(null);
          setPlanLimitReached(false);
        },
        (error: unknown) => {
          if (!active || invoiceSaveSequenceRef.current !== sequence) return;
          if (isFreePlanLimitError(error)) {
            setPlanLimitReached(true);
            setInvoiceSaveStatus('idle');
            setInvoiceSaveError(null);
          } else {
            setInvoiceSaveStatus('error');
            setInvoiceSaveError(error instanceof Error ? error.message : 'Could not save your invoice.');
          }
        }
      );
    }, 450);
    invoiceSaveTimerRef.current = timer;

    return () => {
      active = false;
      window.clearTimeout(timer);
      invoiceSaveTimerRef.current = null;
      if (invoiceSaveSequenceRef.current === sequence) invoiceSaveSequenceRef.current += 1;
    };
  }, [
    authUserId,
    drafts.length,
    hasSavedInvoice,
    invoice,
    invoiceDirty,
    invoiceSaveRetry,
    profileLoading,
    savedInvoiceCount,
    unlimitedPlan,
    workspaceOwnerId,
    workspaceStatus,
  ]);

  useEffect(() => {
    if (
      !authUserId
      || workspaceOwnerId !== authUserId
      || workspaceStatus !== 'ready'
      || !rateInputsDirty
    ) return;

    const snapshot = rateInputs;
    const sequence = ++rateSaveSequenceRef.current;
    let active = true;
    startTransition(() => setRateSaveStatus('saving'));
    const timer = window.setTimeout(() => {
      rateSaveTimerRef.current = null;
      const owner = authUserId;
      const operation = rateSaveQueueRef.current.then(async () => {
        if (authUserIdRef.current !== owner) return;
        await saveRateCalculation(owner, snapshot);
      });
      rateSaveQueueRef.current = operation.catch(() => undefined);
      void operation.then(
        () => {
          if (!active || rateSaveSequenceRef.current !== sequence) return;
          setHasSavedRateInputs(true);
          setRateInputsDirty(false);
          setRateSaveStatus('saved');
          setRateSaveError(null);
        },
        (error: unknown) => {
          if (!active || rateSaveSequenceRef.current !== sequence) return;
          setRateSaveStatus('error');
          setRateSaveError(error instanceof Error ? error.message : 'Could not save your rate calculation.');
        }
      );
    }, 450);
    rateSaveTimerRef.current = timer;

    return () => {
      active = false;
      window.clearTimeout(timer);
      rateSaveTimerRef.current = null;
      if (rateSaveSequenceRef.current === sequence) rateSaveSequenceRef.current += 1;
    };
  }, [authUserId, rateInputs, rateInputsDirty, rateSaveRetry, workspaceOwnerId, workspaceStatus]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      if (toastExitTimerRef.current !== null) {
        window.clearTimeout(toastExitTimerRef.current);
        toastExitTimerRef.current = null;
      }
    };
  }, []);

  const handleStateOrCountryChange = useCallback(
    (nextInvoice: InvoiceData) => {
      const nextMode = determineTaxMode(nextInvoice);
      if (nextMode === 'export') {
        notify('Switched to 0% GST — Export of Services under LUT', 'amber');
      } else if (nextMode === 'intra') {
        notify(`Switched to CGST + SGST — Intra-state (${nextInvoice.sender.state || 'Same state'})`, 'tax');
      } else {
        notify(
          `Switched to IGST — Inter-state (${nextInvoice.sender.state || '—'} → ${nextInvoice.client.state || '—'})`,
          'tax'
        );
      }
      lastTaxModeRef.current = nextMode;
    },
    [notify]
  );

  const handlePrint = () => {
    if (!requireAuth('print_pdf', invoice)) return;
    const prevTitle = document.title;
    const safeInvNo = (invoice.meta.invoiceNumber || 'Invoice').replace(/[^\w-]+/g, '_');
    const safeClient = (invoice.client.company || invoice.client.name || '').replace(/[^\w-]+/g, '_');
    document.title = safeClient ? `${safeInvNo}_${safeClient}_ZyroBill` : `${safeInvNo}_ZyroBill`;

    const printInvoice = () => {
      try {
        if (!document.getElementById('invoice-print-root')) {
          throw new Error('Invoice preview is not ready to print.');
        }
        window.print();
        window.setTimeout(() => {
          document.title = prevTitle;
        }, 300);
      } catch (error) {
        document.title = prevTitle;
        notify(error instanceof Error ? error.message : 'Could not open the print dialog.', 'amber');
      }
    };

    if (route !== '/invoices') {
      navigate('/invoices');
      window.setTimeout(printInvoice, 180);
    } else {
      printInvoice();
    }
  };

  const handleSaveDraft = async () => {
    if (!requireAuth('save_invoice', invoice)) return;
    if (!authUserId) return;

    if (profileLoading) {
      notify('Loading your account plan. Please try saving again in a moment.', 'info');
      return;
    }
    if (atFreePlanLimit) {
      setPlanLimitReached(true);
      return;
    }

    setDraftSaving(true);
    try {
      const summary = createDraftSummary(invoice, `guest-${Date.now()}`);
      const payload = {
        invoiceNumber: summary.invoiceNumber,
        clientLabel: summary.clientLabel,
        status: summary.status,
        amountPaid: summary.amountPaid,
        dueDate: summary.dueDate,
        paidAt: summary.paidAt,
        lastRemindedAt: summary.lastRemindedAt,
        reminderCount: summary.reminderCount,
        netPayable: summary.netPayable,
        currency: summary.currency,
        updatedAt: summary.updatedAt,
        data: summary.data,
      };
      const saved = await createInvoiceDraft(authUserId, payload);
      setDrafts((previous) => [saved, ...previous]);
      notify(`Saved draft ${saved.invoiceNumber} to your account`, 'success');
    } catch (error) {
      if (isFreePlanLimitError(error)) {
        setPlanLimitReached(true);
      } else {
        notify(error instanceof Error ? error.message : 'Could not save your draft.', 'amber');
      }
    } finally {
      setDraftSaving(false);
    }
  };

  const handleLoadDraft = (draft: SavedDraftSummary) => {
    updateInvoice(() => ({
      ...(JSON.parse(JSON.stringify(draft.data)) as InvoiceData),
      status: draft.status,
      amountPaid: draft.amountPaid,
      dueDate: draft.dueDate,
      ...(draft.paidAt ? { paidAt: draft.paidAt } : {}),
    }));
    navigate('/invoices');
    notify(`Loaded draft ${draft.invoiceNumber}`, 'info');
  };

  const handleGenerateNextInvoice = async (source: SavedDraftSummary) => {
    if (!isProActive) {
      requireProFeature('Recurring invoice automation');
      return;
    }
    const isCurrentInvoice = source.id === `current-${invoice.id}` && hasSavedInvoice;
    const sourceDraft = drafts.find((draft) => draft.id === source.id);
    if (!isCurrentInvoice && !sourceDraft) {
      notify('This recurring invoice is no longer available. Reload the workspace and try again.', 'amber');
      return;
    }
    if (!source.data.recurring.enabled) {
      notify('Enable a recurring schedule before generating the next invoice.', 'info');
      return;
    }
    if (profileLoading && authUserId) {
      notify('Loading your account plan. Please try again in a moment.', 'info');
      return;
    }

    let generated: ReturnType<typeof createNextRecurringInvoice>;
    try {
      generated = createNextRecurringInvoice(source.data, source.id);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Could not generate the next invoice.', 'amber');
      return;
    }

    const existingGenerated = drafts.find((draft) => draft.data.id === generated.invoice.id);
    if (!existingGenerated && authUserId && atFreePlanLimit) {
      setPlanLimitReached(true);
      return;
    }

    setDraftSaving(true);
    let generatedNumber = existingGenerated?.invoiceNumber ?? generated.invoice.meta.invoiceNumber;
    try {
      if (!existingGenerated) {
        const summary = createDraftSummary(generated.invoice, `guest-${Date.now()}`);
        if (authUserId) {
          const saved = await createInvoiceDraft(authUserId, {
            invoiceNumber: summary.invoiceNumber,
            clientLabel: summary.clientLabel,
            status: summary.status,
            amountPaid: summary.amountPaid,
            dueDate: summary.dueDate,
            paidAt: summary.paidAt,
            lastRemindedAt: summary.lastRemindedAt,
            reminderCount: summary.reminderCount,
            netPayable: summary.netPayable,
            currency: summary.currency,
            updatedAt: summary.updatedAt,
            data: summary.data,
          });
          setDrafts((previous) => [saved, ...previous]);
          generatedNumber = saved.invoiceNumber;
        } else {
          setDrafts((previous) => [summary, ...previous]);
          guestWorkspaceEditedRef.current = true;
          guestDraftsChangedRef.current = true;
          setHasWorkspaceChanges(true);
        }
      }
    } catch (error) {
      if (isFreePlanLimitError(error)) {
        setPlanLimitReached(true);
      } else {
        notify(error instanceof Error ? error.message : 'Could not save the generated invoice.', 'amber');
      }
      setDraftSaving(false);
      return;
    }

    const updatedAt = new Date().toISOString();
    const updatedSourceData: InvoiceData = {
      ...source.data,
      recurring: {
        ...source.data.recurring,
        nextRunDate: generated.nextRunDate,
      },
      updatedAt,
    };
    try {
      if (isCurrentInvoice) {
        updateInvoice((previous) => previous.id === source.data.id
          ? updatedSourceData
          : previous);
      } else if (sourceDraft) {
        const updatedSourceDraft: SavedDraftSummary = {
          ...sourceDraft,
          updatedAt,
          data: updatedSourceData,
        };
        if (authUserId) {
          const saved = await updateInvoiceDraft(authUserId, sourceDraft.id, updatedSourceDraft);
          setDrafts((previous) => previous.map((draft) => draft.id === saved.id ? saved : draft));
        } else {
          setDrafts((previous) => previous.map((draft) => draft.id === sourceDraft.id ? updatedSourceDraft : draft));
          guestWorkspaceEditedRef.current = true;
          guestDraftsChangedRef.current = true;
          setHasWorkspaceChanges(true);
        }
      }
      notify(
        existingGenerated
          ? `Invoice ${generatedNumber} was already generated; recurring schedule advanced.`
          : `Generated recurring invoice ${generatedNumber}.`,
        'success',
      );
    } catch (error) {
      notify(
        `Invoice ${generatedNumber} was saved, but its recurring schedule could not be advanced. ${error instanceof Error ? error.message : ''}`.trim(),
        'amber',
      );
    } finally {
      setDraftSaving(false);
    }
  };

  const handleRecordReminder = async (entry: SavedDraftSummary) => {
    const lastRemindedAt = new Date().toISOString();
    if (entry.id === `current-${invoice.id}`) {
      updateInvoice((previous) => ({
        ...previous,
        lastRemindedAt,
        reminderCount: previous.reminderCount + 1,
        updatedAt: lastRemindedAt,
      }));
      return;
    }

    if (reminderUpdatesRef.current.has(entry.id)) return;
    const existing = drafts.find((draft) => draft.id === entry.id);
    if (!existing) {
      notify('Reminder was prepared, but this saved invoice is no longer available to update.', 'amber');
      return;
    }

    const updatedAt = lastRemindedAt;
    const reminderCount = existing.reminderCount + 1;
    const updatedData = normalizeInvoicePaymentFields({
      ...existing.data,
      lastRemindedAt,
      reminderCount,
      updatedAt,
    });
    const updatedSummary: SavedDraftSummary = {
      ...existing,
      lastRemindedAt,
      reminderCount,
      updatedAt,
      data: updatedData,
    };

    if (!authUserId) {
      setDrafts((previous) => previous.map((draft) => draft.id === entry.id ? updatedSummary : draft));
      guestWorkspaceEditedRef.current = true;
      guestDraftsChangedRef.current = true;
      setHasWorkspaceChanges(true);
      return;
    }

    reminderUpdatesRef.current.add(entry.id);
    setDraftSaving(true);
    try {
      const saved = await updateInvoiceDraft(authUserId, entry.id, updatedSummary);
      setDrafts((previous) => previous.map((draft) => draft.id === saved.id ? saved : draft));
    } catch (error) {
      notify(
        `Reminder was prepared, but its activity could not be saved. ${error instanceof Error ? error.message : ''}`.trim(),
        'amber',
      );
    } finally {
      reminderUpdatesRef.current.delete(entry.id);
      setDraftSaving(false);
    }
  };

  const handleUpdateDraftPayment = async (
    draftId: string,
    status: InvoiceData['status'],
    requestedAmountPaid?: number
  ) => {
    if (draftPaymentUpdatesRef.current.has(draftId)) return;
    const existing = drafts.find((draft) => draft.id === draftId);
    if (!existing) return;

    const amountPaid = resolveAmountPaid(
      status === 'paid' ? existing.netPayable : requestedAmountPaid ?? existing.amountPaid,
      existing.advanceReceived ?? 0,
      existing.netPayable,
    );
    const nextStatus = status === 'partial' && amountPaid === 0 ? 'sent' : status;
    const paidAt = amountPaid >= existing.netPayable && existing.netPayable > 0
      ? existing.paidAt || todayIsoDate()
      : undefined;
    const updatedAt = new Date().toISOString();
    const updatedData = normalizeInvoicePaymentFields({
      ...existing.data,
      status: nextStatus,
      amountPaid,
      dueDate: existing.dueDate,
      paidAt,
      updatedAt,
    });
    const effectiveStatus = getEffectiveInvoiceStatus(updatedData, existing.netPayable);
    const updatedSummary: SavedDraftSummary = {
      ...existing,
      status: effectiveStatus,
      amountPaid,
      dueDate: existing.dueDate,
      paidAt,
      netPayable: existing.netPayable,
      updatedAt,
      data: { ...updatedData, status: effectiveStatus },
    };

    if (!authUserId) {
      setDrafts((previous) => previous.map((draft) => draft.id === draftId ? updatedSummary : draft));
      guestWorkspaceEditedRef.current = true;
      guestDraftsChangedRef.current = true;
      setHasWorkspaceChanges(true);
      notify(`Updated payment status for ${existing.invoiceNumber}`, 'success');
      return;
    }

    draftPaymentUpdatesRef.current.add(draftId);
    setDraftSaving(true);
    try {
      const saved = await updateInvoiceDraft(authUserId, draftId, updatedSummary);
      setDrafts((previous) => previous.map((draft) => draft.id === draftId ? saved : draft));
      notify(`Updated payment status for ${existing.invoiceNumber}`, 'success');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Could not update the saved invoice payment.', 'amber');
    } finally {
      draftPaymentUpdatesRef.current.delete(draftId);
      setDraftSaving(false);
    }
  };

  const handleDeleteDraft = async (id: string) => {
    if (authUserId) {
      setDraftSaving(true);
      try {
        await deleteInvoiceDraft(authUserId, id);
      } catch (error) {
        notify(error instanceof Error ? error.message : 'Could not delete the draft.', 'amber');
        setDraftSaving(false);
        return;
      }
    } else {
      guestWorkspaceEditedRef.current = true;
      guestDraftsChangedRef.current = true;
      setHasWorkspaceChanges(true);
    }
    setDrafts((previous) => previous.filter((draft) => draft.id !== id));
    if (!unlimitedPlan && drafts.length - 1 + Number(hasSavedInvoice) < FREE_INVOICE_LIMIT) {
      setPlanLimitReached(false);
    }
    setDraftSaving(false);
    notify('Draft removed', 'info');
  };

  const handleImportWorkspace = async () => {
    if (!pendingImport || pendingImport.ownerId !== authUserId) return;
    setImportLoading(true);
    setImportError(null);
    try {
      const { ownerId, legacy, guest, importId } = pendingImport;
      const imports: Promise<unknown>[] = [];
      if (legacy) {
        let legacyCurrent = legacy.currentInvoice;
        if (legacyCurrent && legacy.senderProfile) {
          legacyCurrent = {
            ...legacyCurrent,
            sender: { ...legacyCurrent.sender, ...legacy.senderProfile },
          };
        } else if (!legacyCurrent && legacy.senderProfile) {
          legacyCurrent = createBlankInvoice(legacy.senderProfile);
        }

        if (legacyCurrent) {
          const currentDraft = createDraftSummary(legacyCurrent, 'legacy-current');
          const payload = {
            invoiceNumber: currentDraft.invoiceNumber,
            clientLabel: currentDraft.clientLabel,
            status: currentDraft.status,
            amountPaid: currentDraft.amountPaid,
            dueDate: currentDraft.dueDate,
            paidAt: currentDraft.paidAt,
            lastRemindedAt: currentDraft.lastRemindedAt,
            reminderCount: currentDraft.reminderCount,
            netPayable: currentDraft.netPayable,
            currency: currentDraft.currency,
            updatedAt: currentDraft.updatedAt,
            data: currentDraft.data,
          };
          imports.push(createInvoiceDraft(ownerId, payload, 'legacy:current'));
        }
        for (const draft of legacy.drafts) {
          const payload = {
            invoiceNumber: draft.invoiceNumber,
            clientLabel: draft.clientLabel,
            status: draft.status,
            amountPaid: draft.amountPaid,
            dueDate: draft.dueDate,
            paidAt: draft.paidAt,
            lastRemindedAt: draft.lastRemindedAt,
            reminderCount: draft.reminderCount,
            netPayable: draft.netPayable,
            currency: draft.currency,
            updatedAt: draft.updatedAt,
            data: draft.data,
          };
          imports.push(createInvoiceDraft(ownerId, payload, `legacy:draft:${draft.id}`));
        }
      }

      if (guest?.invoiceChanged) {
        const draft = createDraftSummary(guest.invoice, `guest-${importId}-invoice`);
        const payload = {
          invoiceNumber: draft.invoiceNumber,
          clientLabel: draft.clientLabel,
          status: draft.status,
          amountPaid: draft.amountPaid,
          dueDate: draft.dueDate,
          paidAt: draft.paidAt,
          lastRemindedAt: draft.lastRemindedAt,
          reminderCount: draft.reminderCount,
          netPayable: draft.netPayable,
          currency: draft.currency,
          updatedAt: draft.updatedAt,
          data: draft.data,
        };
        imports.push(createInvoiceDraft(ownerId, payload, `guest:${importId}:invoice`));
      }
      if (guest?.draftsChanged) {
        for (const draft of guest.drafts) {
          const payload = {
            invoiceNumber: draft.invoiceNumber,
            clientLabel: draft.clientLabel,
            status: draft.status,
            amountPaid: draft.amountPaid,
            dueDate: draft.dueDate,
            paidAt: draft.paidAt,
            lastRemindedAt: draft.lastRemindedAt,
            reminderCount: draft.reminderCount,
            netPayable: draft.netPayable,
            currency: draft.currency,
            updatedAt: draft.updatedAt,
            data: draft.data,
          };
          imports.push(createInvoiceDraft(ownerId, payload, `guest:${importId}:draft:${draft.id}`));
        }
      }
      if (guest?.rateInputsChanged && guest.rateInputs) {
        imports.push(saveRateCalculation(ownerId, guest.rateInputs));
      }

      await Promise.all(imports);
      if (legacy?.hasData && !pendingImport.legacyError) clearLegacyWorkspace();

      const [cloudInvoice, cloudDrafts, cloudRateInputs] = await Promise.all([
        readCurrentInvoice(ownerId),
        listInvoiceDrafts(ownerId),
        readRateCalculation(ownerId),
      ]);
      applyLoadedWorkspace(ownerId, {
        invoice: cloudInvoice,
        drafts: cloudDrafts,
        rateInputs: cloudRateInputs,
      });
      notify(
        imports.length > 0
          ? 'Workspace data imported as saved drafts; your current account invoice was left unchanged.'
          : 'No guest or browser data needed importing. Your account workspace is ready.',
        'success'
      );
    } catch (error) {
      if (isFreePlanLimitError(error)) setPlanLimitReached(true);
      setImportError(error instanceof Error ? error.message : 'Could not import workspace data.');
    } finally {
      setImportLoading(false);
    }
  };

  const handleContinueWithCloud = () => {
    if (!pendingImport || pendingImport.ownerId !== authUserId) return;
    applyLoadedWorkspace(pendingImport.ownerId, pendingImport.cloud);
  };

  const handleCopyWhatsApp = async () => {
    const message = buildWhatsAppMessage(invoice, totals);
    try {
      await navigator.clipboard.writeText(message);
      notify('WhatsApp payment message copied', 'success');
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = message;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
        notify('WhatsApp payment message copied', 'success');
      } catch {
        notify('Clipboard blocked — copy manually from invoice', 'amber');
      }
      document.body.removeChild(textarea);
    }
  };

  const handleClearForm = (keepSender: boolean) => {
    const nextInvNo = incrementInvoiceNumber(invoice.meta.invoiceNumber);
    if (keepSender) {
      updateInvoice(() => createBlankInvoice(invoice.sender, nextInvNo));
      notify(`New invoice ${nextInvNo} ready (sender kept)`, 'info');
    } else {
      updateInvoice(() => createBlankInvoice(undefined, 'TXD-2026-001'));
      notify('Cleared all invoice & sender fields', 'info');
    }
  };

  const handleLoadSample = () => {
    updateInvoice(() => createSampleInvoice());
    notify('Loaded sample GST + TDS invoice', 'info');
  };

  const handleConvertLead = useCallback(
    (lead: Pick<Lead, 'client_name' | 'company_name' | 'email' | 'phone'>) => {
      updateInvoice((prev) => ({
        ...prev,
        client: {
          ...prev.client,
          name: lead.client_name || prev.client.name,
          company: lead.company_name || prev.client.company,
          email: lead.email || prev.client.email,
          phone: lead.phone || prev.client.phone,
        },
      }));
      notify('Lead client details prefilled into invoice.', 'info');
    },
    [updateInvoice, notify]
  );

  const handleApplyRateToInvoice = (hourlyRate: number, retainerRate: number) => {
    updateInvoice((prev) => ({
      ...prev,
      meta: { ...prev.meta, currency: 'INR' },
      items: [
        {
          id: `item-${Date.now()}`,
          description: 'Freelance Consulting & Development Services',
          hsnSac: '998314',
          quantity: 1,
          rate: hourlyRate > 0 ? hourlyRate : retainerRate,
          gstRate: 18,
        },
      ],
      updatedAt: new Date().toISOString(),
    }));
    navigate('/invoices');
    notify(`Sent ₹${hourlyRate.toLocaleString('en-IN')}/hr to Invoice Studio`, 'success');
  };

  const handleLaunchWithTaxMode = (mode: TaxMode) => {
    updateInvoice((prev) => {
      if (mode === 'export') {
        return {
          ...prev,
          meta: { ...prev.meta, currency: 'USD', lutNumber: prev.meta.lutNumber || 'AD290326012345X' },
          client: { ...prev.client, country: 'Outside India', countryName: 'United States' },
          tds: { ...prev.tds, enabled: false },
          updatedAt: new Date().toISOString(),
        };
      }
      if (mode === 'intra') {
        return {
          ...prev,
          meta: { ...prev.meta, currency: 'INR' },
          client: { ...prev.client, country: 'India', state: prev.sender.state || 'Karnataka' },
          updatedAt: new Date().toISOString(),
        };
      }
      const otherState = prev.sender.state === 'Maharashtra' ? 'Karnataka' : 'Maharashtra';
      return {
        ...prev,
        meta: { ...prev.meta, currency: 'INR' },
        client: { ...prev.client, country: 'India', state: otherState },
        updatedAt: new Date().toISOString(),
      };
    });
    navigate('/invoices');
    if (mode === 'export') {
      notify('Opened Export LUT (0% GST) invoice scenario', 'amber');
    } else if (mode === 'intra') {
      notify('Opened Intra-State (CGST + SGST) invoice scenario', 'tax');
    } else {
      notify('Opened Inter-State (IGST) invoice scenario', 'tax');
    }
  };

  const workspaceReady =
    authReady
    && workspaceStatus === 'ready'
    && workspaceOwnerId === authUserId;

  const renderWorkspaceStatus = () => {
    if (!authReady || workspaceStatus === 'loading' || workspaceOwnerId !== authUserId) {
      return (
        <div role="status" className="surface-card rounded-2xl p-8 text-center text-sm text-slate-600">
          Loading your workspace…
        </div>
      );
    }

    if (workspaceStatus === 'error') {
      return (
        <div role="alert" className="surface-card rounded-2xl border border-[#0F4C3A]/20 bg-[#E6F2EC] p-6 text-sm text-[#0B3B2E]">
          <p>{workspaceError ?? 'Could not load your workspace.'}</p>
          <button
            type="button"
            onClick={() => setWorkspaceRetry((attempt) => attempt + 1)}
            className="mt-3 font-semibold underline"
          >
            Retry loading workspace
          </button>
        </div>
      );
    }

    if (workspaceStatus === 'import-pending' && pendingImport) {
      const hasImportableData =
        Boolean(pendingImport.legacy?.hasData)
        || Boolean(pendingImport.guest?.invoiceChanged)
        || Boolean(pendingImport.guest?.draftsChanged)
        || Boolean(pendingImport.guest?.rateInputsChanged);
      return (
        <section className="surface-card rounded-2xl border border-[#0F4C3A]/20 bg-white p-6 sm:p-8">
          <p className="font-body text-xs font-semibold uppercase tracking-wider text-[#0F4C3A]">
            Workspace import
          </p>
          <h2 className="mt-2 font-display text-2xl font-medium text-[#13221C]">
            Bring your existing work into this account?
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">
            Existing browser and guest invoices will be added as saved drafts. They will not replace your current account invoice.
            {pendingImport.legacy?.hasData
              ? ` Found ${pendingImport.legacy.drafts.length + Number(Boolean(pendingImport.legacy.currentInvoice || pendingImport.legacy.senderProfile))} browser item(s).`
              : ''}
            {pendingImport.guest
              ? ' Your guest edits will also be included if you import.'
              : ''}
          </p>
          {pendingImport.legacyError && (
            <p role="alert" className="mt-3 rounded-xl bg-[#E6F2EC] px-4 py-3 text-sm text-[#0B3B2E]">
              {pendingImport.legacyError} Browser data will be left untouched.
            </p>
          )}
          {importError && (
            <p role="alert" className="mt-3 rounded-xl bg-[#E6F2EC] px-4 py-3 text-sm text-[#0B3B2E]">
              {importError} You can retry; successfully imported items are safe to retry.
            </p>
          )}
          {planLimitReached && !unlimitedPlan && (
            <div role="status" className="mt-3 rounded-xl border border-[#0F4C3A]/25 bg-[#E6F2EC] px-4 py-3 text-sm leading-relaxed text-[#0B3B2E]">
              Free plan limit reached: up to {FREE_INVOICE_LIMIT} saved invoices and drafts (combined). Upgrade to Pro to continue.
              <button
                type="button"
                onClick={() => navigate('/pricing')}
                className="mt-3 rounded-full border border-[#0F4C3A]/25 bg-white px-4 py-2 text-sm font-semibold text-[#0F4C3A] hover:bg-[#E6F2EC]"
              >
                See plans
              </button>
            </div>
          )}
          <div className="mt-5 flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={() => void handleImportWorkspace()}
              disabled={importLoading || !hasImportableData}
              className="btn-press rounded-full bg-[#0F4C3A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#093327] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {importLoading ? 'Importing…' : 'Import as saved drafts'}
            </button>
            <button
              type="button"
              onClick={handleContinueWithCloud}
              disabled={importLoading}
              className="rounded-full border border-slate-900/10 bg-white px-5 py-2.5 text-sm font-semibold text-[#13221C] hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Continue with account data
            </button>
          </div>
        </section>
      );
    }

    return null;
  };

  const renderGuestNotice = () => (
    <div className="mb-5 flex flex-col gap-3 rounded-xl border border-[#0F4C3A]/20 bg-[#E6F2EC] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm leading-relaxed text-[#0B3B2E]">
        Guest work is kept in memory only and will not persist after leaving or reloading this page.
        {hasWorkspaceChanges ? ' Sign in now to import these edits as saved drafts.' : ' Sign in to save your work to your account.'}
      </p>
      <button
        type="button"
        onClick={() => openAuthModal('login')}
        className="shrink-0 rounded-full bg-[#0F4C3A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#093327]"
      >
        Sign in
      </button>
    </div>
  );

  const renderPlanLimitNotice = () => planLimitReached && !unlimitedPlan ? (
    <div role="status" className="mb-5 rounded-xl border border-[#0F4C3A]/25 bg-[#E6F2EC] px-4 py-3 text-sm leading-relaxed text-[#0B3B2E]">
      <p>
        Free plan limit reached: up to {FREE_INVOICE_LIMIT} saved invoices and drafts (combined). Upgrade to Pro to continue.
      </p>
      <button
        type="button"
        onClick={() => navigate('/pricing')}
        className="mt-2 rounded-full border border-[#0F4C3A]/25 bg-white px-4 py-2 text-sm font-semibold text-[#0F4C3A] hover:bg-[#E6F2EC]"
      >
        See plans
      </button>
    </div>
  ) : null;

  const renderInvoiceSaveStatus = () => {
    if (!authUserId) return null;
    if (invoiceSaveError) {
      return (
        <div role="alert" className="mb-5 flex flex-col gap-2 rounded-xl border border-[#0F4C3A]/20 bg-[#E6F2EC] px-4 py-3 text-sm text-[#0B3B2E] sm:flex-row sm:items-center sm:justify-between">
          <span>{invoiceSaveError}</span>
          <button
            type="button"
            onClick={() => setInvoiceSaveRetry((attempt) => attempt + 1)}
            className="shrink-0 font-semibold underline"
          >
            Retry save
          </button>
        </div>
      );
    }
    if (invoiceSaveStatus === 'saving') {
      return <p role="status" className="mb-4 text-sm text-slate-500">Saving invoice to your account…</p>;
    }
    if (invoiceSaveStatus === 'saved') {
      return <p role="status" className="mb-4 text-sm text-[#0F4C3A]">Invoice saved to your account.</p>;
    }
    return null;
  };

  const cloudConfigMissing = supabase === null;
  const showCloudBanner = (cloudConfigMissing || (workspaceStatus === 'error' && isLikelyNetworkError(workspaceError))) && !cloudNoticeDismissed;

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar
        route={route}
        onNavigate={navigate}
        onDownloadPdf={handlePrint}
        onOpenAuth={openAuthModal}
        userEmail={currentProfile?.email ?? authUser?.email ?? null}
        userPlan={currentProfile?.plan ?? null}
        planIsActive={isProActive}
        planValidUntil={currentProfile?.valid_until ?? null}
        profileLoading={profileLoading}
        profileError={profileError}
        authReady={authReady}
        authLoading={authLoading}
        onSignOut={handleSignOut}
      />

      {showCloudBanner && (
        <div role="alert" className="no-print border-b border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <div className="mx-auto flex max-w-[1400px] items-start justify-between gap-3">
            <div>
              <p className="font-semibold">Cloud unavailable — edits stay in this browser.</p>
              <p className="mt-1">
                Sign-in, saving invoices/payments, and cloud sync need a working connection. Your work stays in this browser and is not lost.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCloudNoticeDismissed(true)}
              aria-label="Dismiss cloud unavailable notice"
              className="shrink-0 rounded-full border border-amber-300 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {sessionExpired && (
        <div role="alert" className="no-print border-b border-[#CFE5DA] bg-[#E6F2EC] px-4 py-3 text-sm text-[#0B3B2E]">
          <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-3">
            <p>
              Your session expired. Your unsaved changes are kept in this browser. Sign in again to save them, or continue as a guest.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => openAuthModal('login')}
                className="rounded-full bg-[#0F4C3A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#093327]"
              >
                Sign in again
              </button>
              <button
                type="button"
                onClick={() => setSessionExpired(false)}
                className="rounded-full border border-[#0F4C3A]/25 bg-white px-4 py-2 text-sm font-semibold text-[#0F4C3A] hover:bg-[#E6F2EC]"
              >
                Continue as Guest
              </button>
            </div>
          </div>
        </div>
      )}

      {authUserId && !profileLoading && profileError && (
        <div role="alert" className="no-print border-b border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-3">
            <p>
              {profileError} Your workspace remains available; retry to reload your account plan.
            </p>
            <button
              type="button"
              onClick={() => setProfileRetry((attempt) => attempt + 1)}
              className="shrink-0 rounded-full border border-amber-300 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
            >
              Retry profile
            </button>
          </div>
        </div>
      )}

      <main className="flex-1">
        <Suspense fallback={<RouteFallback />}>
        {route === '/' && (
          <HomePage onNavigate={navigate} onLaunchWithTaxMode={handleLaunchWithTaxMode} />
        )}
        {route === '/invoices' && (workspaceReady ? (
          <ErrorBoundary>
            <div className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8">
              {!authUserId && renderGuestNotice()}
              {renderPlanLimitNotice()}
              {authUserId && !hasSavedInvoice && !invoiceDirty && (
                <p className="mb-5 rounded-xl border border-slate-900/[0.08] bg-white px-4 py-3 text-sm text-slate-600">
                  No saved current invoice yet. Your edits will be saved automatically; use <strong>Load Sample</strong> if you want example data.
                </p>
              )}
              {renderInvoiceSaveStatus()}
              <InvoiceStudio
                invoice={invoice}
                totals={totals}
                drafts={drafts}
                onChange={updateInvoice}
                onPrint={handlePrint}
                onSaveDraft={() => void handleSaveDraft()}
                onLoadDraft={handleLoadDraft}
                onGenerateNextInvoice={(draft) => void handleGenerateNextInvoice(draft)}
                onDeleteDraft={(id) => void handleDeleteDraft(id)}
                onUpdateDraftPayment={(id, status, amountPaid) => handleUpdateDraftPayment(id, status, amountPaid)}
                onCopyWhatsApp={handleCopyWhatsApp}
                onRecordReminder={(entry) => void handleRecordReminder(entry)}
                onClearForm={handleClearForm}
                onLoadSample={handleLoadSample}
                onNotify={notify}
                onStateOrCountryChange={handleStateOrCountryChange}
                isAuthenticated={Boolean(authUserId)}
                hasSavedInvoice={hasSavedInvoice}
                draftSaving={draftSaving}
                requireAuth={requireAuth}
                pendingAuthAction={pendingAuthAction}
                onClearPendingAuth={() => setPendingAuthActionState(null)}
                isProActive={isProActive}
              />
            </div>
          </ErrorBoundary>
        ) : (
          <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">{renderWorkspaceStatus()}</div>
        ))}
        {route === '/cashflow' && (workspaceReady ? (
          <ErrorBoundary>
            <CashflowWorkspace
              key={authUserId ?? 'guest'}
              userId={authUserId}
              invoice={invoice}
              drafts={drafts}
              hasSavedInvoice={hasSavedInvoice}
              invoiceDirty={invoiceDirty}
              onChangeInvoice={updateInvoice}
              onNavigateToInvoice={() => navigate('/invoices')}
              onNavigateToLeads={() => navigate('/leads')}
              onPersistPrimaryInvoicePayment={persistPrimaryInvoicePayment}
              onRequireAuth={() => {
                openAuthModal('login');
                return false;
              }}
              onNotify={notify}
            />
          </ErrorBoundary>
        ) : (
          <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">{renderWorkspaceStatus()}</div>
        ))}
        {route === '/rate-calculator' && (workspaceReady ? (
          <div>
            {!authUserId && <div className="mx-auto max-w-[1400px] px-4 pt-6 sm:px-6 lg:px-8">{renderGuestNotice()}</div>}
            <RateCalculator
              onApplyRateToInvoice={handleApplyRateToInvoice}
              inputs={rateInputs}
              onInputsChange={updateRateInput}
              isAuthenticated={Boolean(authUserId)}
              calculationLoading={false}
              calculationSaving={rateSaveStatus === 'saving'}
              calculationError={rateSaveError}
              hasSavedCalculation={hasSavedRateInputs}
              onRetrySave={() => setRateSaveRetry((attempt) => attempt + 1)}
            />
          </div>
        ) : (
          <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">{renderWorkspaceStatus()}</div>
        ))}
        {route === '/guides' && <GuidesPage onNotify={notify} />}
        {route === '/pricing' && (
          <PricingPage
            onNavigate={navigate}
            onOpenUpgrade={handleOpenUpgrade}
            isProActive={isProActive}
          />
        )}
        {route === '/privacy-policy' && <PrivacyPage onNavigate={navigate} />}
        {route === '/terms-of-service' && <TermsPage onNavigate={navigate} />}
        {route === '/privacy' && <PrivacyPage onNavigate={navigate} />}
        {route === '/terms' && <TermsPage onNavigate={navigate} />}
        {route === '/contact' && <ContactPage onNavigate={navigate} />}
        {route === '/leads' && (workspaceReady ? (
          <LeadsPage onNavigate={navigate} onNotify={notify} onConvertLead={handleConvertLead} userId={authUserId} requireAuth={requireAuth} pendingAuthAction={pendingAuthAction} onClearPendingAuth={() => setPendingAuthActionState(null)} />
        ) : (
          <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">{renderWorkspaceStatus()}</div>
        ))}
        </Suspense>
      </main>

      <Footer onNavigate={navigate} />
      <Toast toast={toast} onDismiss={dismissToast} />
      <AuthModal
        mode={authMode}
        onClose={closeAuthModal}
        onSubmit={handleAuthSubmit}
        onClearFeedback={clearAuthFeedback}
        loading={authLoading}
        error={authError}
        successMessage={authSuccessMessage}
        configurationError={supabaseConfigurationError}
        pendingAuthAction={pendingAuthAction}
        onResendConfirmation={handleResendConfirmation}
      />
      {proFeatureNotice && (
        <ProFeatureModal
          feature={proFeatureNotice}
          onClose={() => setProFeatureNotice(null)}
          onViewPlans={() => {
            setProFeatureNotice(null);
            navigate('/pricing');
          }}
        />
      )}
      {upgradeModalOpen && (
        <UpgradeModal
          onClose={() => setUpgradeModalOpen(false)}
          userEmail={currentProfile?.email ?? null}
          onSubmit={() => {
            setUpgradeLoading(true);
            setUpgradeError(null);
            // Simulate manual UPI upgrade submission
            setTimeout(() => {
              setUpgradeLoading(false);
              setUpgradeModalOpen(false);
              setUpgradeError(null);
              notify(
                'Upgrade request submitted. Pro activates after we verify your payment.',
                'success'
              );
            }, 1500);
          }}
          loading={upgradeLoading}
          error={upgradeError}
        />
      )}
    </div>
  );
}

export default App;
