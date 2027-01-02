import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  Building2,
  Check,
  CreditCard,
  Download,
  FileText,
  Laptop,
  Plus,
  Receipt,
  Repeat,
  Store,
  Trash2,
  Users,
} from 'lucide-react';
import { CURRENCIES, INDIAN_STATES } from '../data/indiaTaxData';
import {
  acknowledgeLedgerVisit,
  createPayment,
  deleteExpense,
  listExpenses,
  listPayments,
  readBusinessProfile,
  saveBusinessProfile,
  saveExpense,
} from '../lib/database';
import type { BusinessProfile, BusinessType, ExpenseRecord, FinanceInvoiceRow, PaymentMethod, PaymentRecord } from '../types/finance';
import type { CurrencyCode, InvoiceData, InvoiceStatus, SavedDraftSummary } from '../types/invoice';
import { calculateInvoiceTotals } from '../utils/taxCalculations';
import { getEffectiveInvoiceStatus, todayIsoDate } from '../utils/invoicePayments';
import { getRemainingBalance, getRemainingBalanceWithLedger, getTotalReceived, getTotalReceivedWithLedger } from '../utils/paymentBalance';
import { formatCurrency, formatDisplayDate } from '../utils/formatters';

type FinanceTab = 'overview' | 'payments' | 'ledger' | 'expenses' | 'profile';
type FinanceStatus = InvoiceStatus | 'all';

const EMPTY_PROFILE: BusinessProfile = {
  businessType: null,
  ledgerAcknowledgedAt: null,
  businessName: '',
  logoBase64: '',
  address: '',
  gstin: '',
  pan: '',
  bankDetails: '',
  upiId: '',
  defaultState: '',
  defaultCurrency: 'INR',
};

const PAYMENT_METHODS: PaymentMethod[] = ['Bank transfer', 'UPI', 'Cash', 'Card', 'Other'];
const EXPENSE_CATEGORIES = ['Software', 'Travel', 'Equipment', 'Marketing', 'Office', 'Professional services', 'Other'];

const BUSINESS_TYPE_OPTIONS: Array<{
  value: BusinessType;
  title: string;
  description: string;
  examples: string;
  Icon: typeof Laptop;
}> = [
  {
    value: 'freelancer',
    title: 'Freelancer / Independent Professional',
    description: 'For individuals working independently with clients.',
    examples: 'Web developers, graphic designers, video editors, consultants, photographers and digital marketers.',
    Icon: Laptop,
  },
  {
    value: 'small_business',
    title: 'Small Business',
    description: 'For businesses selling products or providing services.',
    examples: 'Retail shops, IT service providers, trading businesses, wholesalers and local service providers.',
    Icon: Store,
  },
  {
    value: 'agency',
    title: 'Agency / Service Company',
    description: 'For teams managing multiple clients and projects.',
    examples: 'Digital marketing agencies, web development agencies, creative studios and consulting firms.',
    Icon: Building2,
  },
];

interface CashflowWorkspaceProps {
  userId: string | null;
  invoice: InvoiceData;
  drafts: SavedDraftSummary[];
  hasSavedInvoice: boolean;
  invoiceDirty: boolean;
  onChangeInvoice: (updater: (previous: InvoiceData) => InvoiceData) => void;
  onNavigateToInvoice: () => void;
  onNavigateToLeads: () => void;
  onPersistPrimaryInvoicePayment: (
    invoiceKey: string,
    amountPaid: number,
    status: InvoiceStatus,
    paidAt?: string,
  ) => Promise<void>;
  onRequireAuth: () => boolean;
  onNotify: (message: string, tone?: 'success' | 'info' | 'tax' | 'amber') => void;
}

interface DashboardShortcut {
  label: string;
  Icon: typeof FileText;
  action: () => void;
  badge?: string;
}

function csvCell(value: string | number): string {
  const raw = String(value);
  const safe = /^[\t\r\n ]*[=+\-@]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

function downloadCsv(filename: string, rows: Array<Array<string | number>>): void {
  const blob = new Blob([`\uFEFF${rows.map((row) => row.map(csvCell).join(',')).join('\r\n')}`], {
    type: 'text/csv;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function statusLabel(status: InvoiceStatus): string {
  return status === 'partial' ? 'Partially Paid' : status.charAt(0).toUpperCase() + status.slice(1);
}

function isValidPaymentDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function isValidPaymentRecord(payment: PaymentRecord): boolean {
  return Number.isFinite(payment.amount)
    && payment.amount > 0
    && isValidPaymentDate(payment.paymentDate)
    && PAYMENT_METHODS.includes(payment.method);
}

function statusClass(status: InvoiceStatus): string {
  if (status === 'paid') return 'border-[#CFE5DA] bg-[#E6F2EC] text-[#0B3B2E]';
  if (status === 'overdue') return 'border-[#E7C5C5] bg-[#FFF1F1] text-[#8B2929]';
  if (status === 'partial') return 'border-[#D8CDA4] bg-[#FFF8E5] text-[#705400]';
  if (status === 'sent') return 'border-[#CFE5DA] bg-white text-[#0B3B2E]';
  return 'border-slate-200 bg-slate-50 text-slate-600';
}

function makeFinanceRows(
  invoice: InvoiceData,
  drafts: SavedDraftSummary[],
  hasSavedInvoice: boolean,
): FinanceInvoiceRow[] {
  const today = todayIsoDate();
  const includeCurrent = hasSavedInvoice
    || calculateInvoiceTotals(invoice).netPayable > 0
    || Boolean(invoice.client.company || invoice.client.name);
  const rows = drafts.filter((draft) => !hasSavedInvoice || draft.data.id !== invoice.id).map((draft): FinanceInvoiceRow => {
    const paid = getTotalReceived(draft);
    return {
      key: draft.data.id,
      invoiceNumber: draft.invoiceNumber || 'Untitled',
      clientLabel: draft.data.client.company || draft.data.client.name || 'Unnamed client',
      invoiceDate: draft.data.meta.invoiceDate,
      dueDate: draft.dueDate,
      status: getEffectiveInvoiceStatus({ ...draft, amountPaid: paid }, draft.netPayable, today),
      currency: draft.currency,
      billed: draft.netPayable,
      received: paid,
      outstanding: getRemainingBalance(draft.netPayable, draft),
    };
  });
  if (includeCurrent) {
    const totals = calculateInvoiceTotals(invoice);
    const paid = getTotalReceived(invoice);
    rows.unshift({
      key: invoice.id,
      invoiceNumber: invoice.meta.invoiceNumber || 'Untitled',
      clientLabel: invoice.client.company || invoice.client.name || 'Unnamed client',
      invoiceDate: invoice.meta.invoiceDate,
      dueDate: invoice.dueDate,
      status: getEffectiveInvoiceStatus({
        ...invoice,
        amountPaid: paid,
      }, totals.netPayable, today),
      currency: invoice.meta.currency,
      billed: totals.netPayable,
      received: paid,
      outstanding: getRemainingBalance(totals.netPayable, invoice),
    });
  }
  return rows;
}

export function CashflowWorkspace({
  userId,
  invoice,
  drafts,
  hasSavedInvoice,
  invoiceDirty,
  onChangeInvoice,
  onNavigateToInvoice,
  onNavigateToLeads,
  onPersistPrimaryInvoicePayment,
  onRequireAuth,
  onNotify,
}: CashflowWorkspaceProps) {
  const [tab, setTab] = useState<FinanceTab>('overview');
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [profile, setProfile] = useState<BusinessProfile>(EMPTY_PROFILE);
  const [loading, setLoading] = useState(Boolean(userId));
  const [saving, setSaving] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [statusFilter, setStatusFilter] = useState<FinanceStatus>('all');
  const [currencyFilter, setCurrencyFilter] = useState<CurrencyCode | 'all'>('all');
  const [paymentInvoice, setPaymentInvoice] = useState<FinanceInvoiceRow | null>(null);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentDate, setPaymentDate] = useState(todayIsoDate());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Bank transfer');
  const [paymentReference, setPaymentReference] = useState('');
  const [editingExpense, setEditingExpense] = useState<ExpenseRecord | null>(null);
  const [expenseTitle, setExpenseTitle] = useState('');
  const [expenseCategory, setExpenseCategory] = useState('Software');
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseDate, setExpenseDate] = useState(todayIsoDate());
  const [expenseNotes, setExpenseNotes] = useState('');
  const [savedBusinessType, setSavedBusinessType] = useState<BusinessType | null>(null);
  const [savedBusinessName, setSavedBusinessName] = useState('');
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [ledgerAcknowledgementError, setLedgerAcknowledgementError] = useState<string | null>(null);
  const [checklistCollapsed, setChecklistCollapsed] = useState(false);
  const [focusRequest, setFocusRequest] = useState(0);
  const [focusSection, setFocusSection] = useState<'payments' | 'ledger' | 'profile' | null>(null);
  const [selectedBusinessType, setSelectedBusinessType] = useState<BusinessType | null>(null);
  const [businessTypeDismissed, setBusinessTypeDismissed] = useState(false);
  const [businessTypeError, setBusinessTypeError] = useState<string | null>(null);
  const paymentSubmissionRef = useRef(false);
  const paymentIdempotencyKeyRef = useRef<string | null>(null);
  const ledgerSectionRef = useRef<HTMLElement | null>(null);
  const paymentsSectionRef = useRef<HTMLElement | null>(null);
  const profileSectionRef = useRef<HTMLFormElement | null>(null);

  useEffect(() => {
    if (!paymentInvoice) paymentIdempotencyKeyRef.current = null;
  }, [paymentInvoice]);

  useEffect(() => {
    paymentIdempotencyKeyRef.current = null;
  }, [paymentAmount, paymentDate, paymentMethod, paymentReference]);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    setPayments([]);
    setExpenses([]);
    setProfile(EMPTY_PROFILE);
    setLoading(true);
    setDataError(null);
    void Promise.all([listPayments(userId), listExpenses(userId), readBusinessProfile(userId)])
      .then(([loadedPayments, loadedExpenses, loadedProfile]) => {
        if (!active) return;
        setPayments(loadedPayments);
        setExpenses(loadedExpenses);
        setProfile(loadedProfile ?? EMPTY_PROFILE);
        setSavedBusinessType(loadedProfile?.businessType ?? null);
        setSavedBusinessName(loadedProfile?.businessName.trim() ?? '');
        if (loadedProfile && !hasSavedInvoice) {
          onChangeInvoice((previous) => ({
            ...previous,
            sender: {
              ...previous.sender,
              businessName: loadedProfile.businessName,
              logoBase64: loadedProfile.logoBase64,
              address: loadedProfile.address,
              gstin: loadedProfile.gstin,
              pan: loadedProfile.pan,
              bankDetails: loadedProfile.bankDetails,
              upiId: loadedProfile.upiId,
              state: loadedProfile.defaultState,
            },
            meta: { ...previous.meta, currency: loadedProfile.defaultCurrency },
          }));
        }
      })
      .catch((error: unknown) => {
        if (!active) return;
        setDataError(error instanceof Error ? error.message : 'Could not load your finance workspace.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [hasSavedInvoice, loadAttempt, onChangeInvoice, userId]);

  useEffect(() => {
    if (!userId) {
      setPayments([]);
      setExpenses([]);
      setProfile(EMPTY_PROFILE);
      setSavedBusinessType(null);
      setSavedBusinessName('');
      setLoading(false);
      setDataError(null);
      return;
    }
    if (focusRequest === 0 || !focusSection) return;
    const frame = window.requestAnimationFrame(() => {
      const target = focusSection === 'ledger'
        ? ledgerSectionRef.current
        : focusSection === 'profile'
          ? profileSectionRef.current
          : paymentsSectionRef.current;
      target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      target?.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [focusRequest, focusSection, userId]);

  const invoiceRows = useMemo(
    () => makeFinanceRows(invoice, drafts, hasSavedInvoice).map((row) => {
      const recordedTotal = payments
        .filter((payment) => payment.invoiceKey === row.key)
        .reduce((sum, payment) => sum + payment.amount, 0);
      const draft = drafts.find((entry) => entry.data.id === row.key);
      const legacyAdvance = draft?.advanceReceived ?? draft?.data.advanceReceived ?? (row.key === invoice.id ? invoice.advanceReceived : 0);
      const received = getTotalReceivedWithLedger({ amountPaid: row.received, advanceReceived: legacyAdvance }, recordedTotal);
      return {
        ...row,
        received,
        outstanding: getRemainingBalanceWithLedger(row.billed, { amountPaid: row.received, advanceReceived: legacyAdvance }, recordedTotal),
        status: getEffectiveInvoiceStatus({ status: row.status, amountPaid: received, dueDate: row.dueDate }, row.billed),
      };
    }),
    [drafts, hasSavedInvoice, invoice, payments],
  );
  const persistedInvoiceRows = invoiceRows.filter((row) => (
    userId !== null
      && (row.key === invoice.id
        ? hasSavedInvoice && !invoiceDirty
        : drafts.some((draft) => draft.data.id === row.key))
  ));
  const ledgerRows = userId ? persistedInvoiceRows : invoiceRows;
  const filteredInvoices = useMemo(() => ledgerRows.filter((row) => {
    const search = query.trim().toLowerCase();
    if (search && !row.invoiceNumber.toLowerCase().includes(search) && !row.clientLabel.toLowerCase().includes(search)) return false;
    if (fromDate && row.invoiceDate < fromDate) return false;
    if (toDate && row.invoiceDate > toDate) return false;
    if (statusFilter !== 'all' && row.status !== statusFilter) return false;
    if (currencyFilter !== 'all' && row.currency !== currencyFilter) return false;
    return true;
  }), [currencyFilter, fromDate, ledgerRows, query, statusFilter, toDate]);
  const currencyGroups = useMemo(() => {
    const currencies = new Set(invoiceRows.map((row) => row.currency));
    currencies.add(profile.defaultCurrency);
    return [...currencies].map((currency) => {
      const rows = invoiceRows.filter((row) => row.currency === currency);
      const expenseTotal = currency === profile.defaultCurrency
        ? expenses.reduce((sum, expense) => sum + expense.amount, 0)
        : 0;
      const received = rows.reduce((sum, row) => sum + row.received, 0);
      return {
        currency,
        invoiced: rows.reduce((sum, row) => sum + row.billed, 0),
        received,
        outstanding: rows.reduce((sum, row) => sum + row.outstanding, 0),
        expenses: expenseTotal,
        profit: currency === profile.defaultCurrency ? received - expenseTotal : null,
      };
    });
  }, [expenses, invoiceRows, profile.defaultCurrency]);
  const clientGroups = useMemo(() => {
    const groups = new Map<string, FinanceInvoiceRow[]>();
    for (const row of filteredInvoices) {
      const key = row.clientLabel.trim().toLowerCase();
      groups.set(key, [...(groups.get(key) ?? []), row]);
    }
    return [...groups.entries()].map(([key, rows]) => ({ key, label: rows[0].clientLabel, rows }));
  }, [filteredInvoices]);

  const meaningfulCurrentInvoice = Boolean(
    userId
      && hasSavedInvoice
      && !invoiceDirty
      && calculateInvoiceTotals(invoice).netPayable > 0
      && (invoice.client.company.trim() || invoice.client.name.trim()),
  );
  const hasMeaningfulSavedInvoice = meaningfulCurrentInvoice;
  const eligiblePaymentRows = invoiceRows.filter((row) => (
    Boolean(userId?.trim())
      && !loading
      && dataError === null
      && row.key === invoice.id
      && hasSavedInvoice
      && !invoiceDirty
      && row.outstanding > 0
  ));
  const eligiblePaymentKeys = new Set(eligiblePaymentRows.map((row) => row.key));
  const exportsReady = !loading && dataError === null;
  const onboardingDataReady = !userId || (!loading && dataError === null);

  const focusFinanceSection = (section: 'payments' | 'ledger' | 'profile') => {
    setFocusSection(section);
    setTab(section);
    setFocusRequest((request) => request + 1);
  };
  const openLedger = () => focusFinanceSection('ledger');
  const openPayments = () => focusFinanceSection('payments');
  const retryFinanceLoad = () => {
    setLoading(true);
    setDataError(null);
    setLoadAttempt((attempt) => attempt + 1);
  };

  const acknowledgeLedger = async () => {
    if (!userId) {
      onRequireAuth();
      return;
    }
    if (!exportsReady) return;
    setSaving(true);
    setLedgerAcknowledgementError(null);
    try {
      const acknowledgedAt = await acknowledgeLedgerVisit(userId);
      setProfile((current) => ({ ...current, ledgerAcknowledgedAt: acknowledgedAt }));
      onNotify('Client Ledger acknowledged. You can revisit it any time.', 'success');
    } catch (error) {
      setLedgerAcknowledgementError(error instanceof Error ? error.message : 'Could not save your ledger acknowledgement.');
    } finally {
      setSaving(false);
    }
  };

  const businessTypeStepVisible = Boolean(
    userId && !loading && !dataError && savedBusinessType === null && !businessTypeDismissed,
  );
  const steps: Array<{ label: string; done: boolean; action: () => void; active: boolean }> = [
    {
      label: 'Business Type',
      done: savedBusinessType !== null,
      active: businessTypeStepVisible,
      action: () => {
        if (!userId) {
          onRequireAuth();
          return;
        }
        if (savedBusinessType) setTab('profile');
        else {
          setTab('overview');
          setBusinessTypeDismissed(false);
        }
      },
    },
    { label: 'Business Profile', done: savedBusinessName.length > 0, action: () => focusFinanceSection('profile'), active: tab === 'profile' },
    { label: 'First Invoice', done: hasMeaningfulSavedInvoice, action: onNavigateToInvoice, active: false },
    { label: 'Record Payment', done: Boolean(userId?.trim()) && payments.some(isValidPaymentRecord), action: openPayments, active: tab === 'payments' },
    { label: 'View Ledger & Export', done: profile.ledgerAcknowledgedAt !== null, action: openLedger, active: tab === 'ledger' },
  ];
  const onboardingComplete = steps.every((step) => step.done);
  const businessTypeShortcuts: DashboardShortcut[] = savedBusinessType === 'freelancer'
    ? [
        { label: 'Create Invoice', Icon: FileText, action: onNavigateToInvoice },
        { label: 'Add Client', Icon: Users, action: onNavigateToLeads },
        { label: 'Track Payments', Icon: CreditCard, action: openPayments },
        { label: 'Manage Expenses', Icon: Receipt, action: () => setTab('expenses') },
      ]
    : savedBusinessType === 'small_business'
      ? [
          { label: 'Create Sales Invoice', Icon: FileText, action: onNavigateToInvoice },
          { label: 'Manage Clients', Icon: Users, action: onNavigateToLeads },
          { label: 'Track Outstanding Payments', Icon: CreditCard, action: openPayments },
          { label: 'Manage Expenses', Icon: Receipt, action: () => setTab('expenses') },
        ]
      : savedBusinessType === 'agency'
        ? [
            { label: 'Create Client Invoice', Icon: FileText, action: onNavigateToInvoice },
            { label: 'Manage Clients', Icon: Users, action: onNavigateToLeads },
            { label: 'Recurring Invoices', Icon: Repeat, action: onNavigateToInvoice },
            { label: 'Track Payments', Icon: CreditCard, action: openPayments },
          ]
        : [];
  const saveBusinessTypeSelection = async () => {
    if (!selectedBusinessType) {
      setBusinessTypeError('Select the option that best describes your business to continue.');
      return;
    }
    if (!userId) {
      onRequireAuth();
      return;
    }
    setSaving(true);
    setBusinessTypeError(null);
    try {
      const saved = await saveBusinessProfile(userId, { ...profile, businessType: selectedBusinessType });
      setProfile(saved);
      setSavedBusinessType(saved.businessType);
      setSavedBusinessName(saved.businessName.trim());
      onNotify('Business type saved. Your workspace shortcuts are personalized.', 'success');
    } catch (error) {
      setBusinessTypeError(error instanceof Error ? error.message : 'Could not save your business type.');
    } finally {
      setSaving(false);
    }
  };

  const exportInvoices = () => {
    if (!exportsReady) return;
    try {
      downloadCsv('zyrobill-invoices.csv', [
        ['Invoice #', 'Client', 'Invoice date', 'Due date', 'Status', 'Currency', 'Total invoiced', 'Money received', 'Outstanding'],
        ...(userId ? persistedInvoiceRows : invoiceRows).map((row) => [row.invoiceNumber, row.clientLabel, row.invoiceDate, row.dueDate, statusLabel(row.status), row.currency, row.billed.toFixed(2), row.received.toFixed(2), row.outstanding.toFixed(2)]),
      ]);
    } catch (error) {
      onNotify(error instanceof Error ? `Could not export invoices: ${error.message}` : 'Could not export invoices.', 'amber');
    }
  };
  const exportPayments = () => {
    if (!exportsReady) return;
    try {
      downloadCsv('zyrobill-payments.csv', [
        ['Payment date', 'Invoice #', 'Client', 'Amount', 'Currency', 'Method', 'Reference'],
        ...payments.map((payment) => [payment.paymentDate, payment.invoiceNumber, payment.clientLabel, payment.amount.toFixed(2), payment.currency, payment.method, payment.reference]),
      ]);
    } catch (error) {
      onNotify(error instanceof Error ? `Could not export payments: ${error.message}` : 'Could not export payments.', 'amber');
    }
  };
  const exportExpenses = () => {
    if (!exportsReady) return;
    try {
      downloadCsv('zyrobill-expenses.csv', [
        ['Date', 'Title', 'Category', 'Amount', 'Currency', 'Notes'],
        ...expenses.map((expense) => [expense.expenseDate, expense.title, expense.category, expense.amount.toFixed(2), profile.defaultCurrency, expense.notes]),
      ]);
    } catch (error) {
      onNotify(error instanceof Error ? `Could not export expenses: ${error.message}` : 'Could not export expenses.', 'amber');
    }
  };

  const beginPayment = (row: FinanceInvoiceRow) => {
    if (!userId?.trim()) {
      onRequireAuth();
      return;
    }
    const persisted = row.key === invoice.id
      && !loading
      && dataError === null
      && hasSavedInvoice
      && !invoiceDirty
      && eligiblePaymentRows.some((eligible) => eligible.key === row.key && eligible.outstanding > 0);
    if (!persisted || row.outstanding <= 0) {
      onNotify('Save an invoice with an outstanding balance before recording a payment.', 'amber');
      return;
    }
    setPaymentInvoice(row);
    setPaymentAmount('');
    setPaymentDate(todayIsoDate());
    setPaymentMethod('Bank transfer');
    setPaymentReference('');
  };

  const recordPayment = async () => {
    if (!paymentInvoice || !userId?.trim()) {
      onRequireAuth();
      return;
    }
    if (paymentSubmissionRef.current) return;
    const amount = Number(paymentAmount);
    if (!Number.isFinite(amount) || amount <= 0 || !isValidPaymentDate(paymentDate)) {
      onNotify('Enter a payment amount greater than zero and a valid payment date.', 'amber');
      return;
    }
    const currentTarget = eligiblePaymentRows.find((row) => row.key === paymentInvoice.key);
    if (
      paymentInvoice.key !== invoice.id
      || loading
      || dataError !== null
      || !hasSavedInvoice
      || invoiceDirty
      || !currentTarget
      || currentTarget.outstanding <= 0
    ) {
      setPaymentInvoice(null);
      onNotify('This invoice is no longer an eligible saved invoice with an outstanding balance.', 'amber');
      return;
    }

    paymentSubmissionRef.current = true;
    if (!paymentIdempotencyKeyRef.current) {
      paymentIdempotencyKeyRef.current = crypto.randomUUID();
    }
    const idempotencyKey = paymentIdempotencyKeyRef.current;
    setSaving(true);
    try {
      let latestPayments: PaymentRecord[];
      try {
        latestPayments = await listPayments(userId);
      } catch (error) {
        onNotify(
          error instanceof Error
            ? `Could not verify the latest invoice balance; payment was not recorded. ${error.message}`
            : 'Could not verify the latest invoice balance; payment was not recorded.',
          'amber',
        );
        return;
      }

      const ledgerTotal = latestPayments
        .filter((payment) => payment.invoiceKey === invoice.id)
        .reduce((sum, payment) => sum + payment.amount, 0);
      const currentReceived = getTotalReceivedWithLedger(invoice, ledgerTotal);
      const currentOutstanding = getRemainingBalanceWithLedger(currentTarget.billed, invoice, ledgerTotal);
      if (currentOutstanding <= 0) {
        setPayments(latestPayments);
      paymentIdempotencyKeyRef.current = null;
      setPaymentInvoice(null);
        onNotify('This invoice no longer has an outstanding balance.', 'amber');
        return;
      }

      const refreshedTarget: FinanceInvoiceRow = {
        ...currentTarget,
        received: currentReceived,
        outstanding: currentOutstanding,
        status: getEffectiveInvoiceStatus({
          status: currentTarget.status,
          amountPaid: currentReceived,
          dueDate: currentTarget.dueDate,
        }, currentTarget.billed),
      };
      setPayments(latestPayments);
      setPaymentInvoice(refreshedTarget);
      if (amount > currentOutstanding
        && !window.confirm(`This payment is ${formatCurrency(amount - currentOutstanding, refreshedTarget.currency)} more than the remaining balance. Record it anyway?`)) return;

      let saved: PaymentRecord;
      try {
        saved = await createPayment(userId, {
          invoiceKey: refreshedTarget.key,
          invoiceNumber: refreshedTarget.invoiceNumber,
          clientLabel: refreshedTarget.clientLabel,
          currency: refreshedTarget.currency,
        }, {
          amount,
          paymentDate,
          method: paymentMethod,
          reference: paymentReference.trim(),
          idempotencyKey,
        });
      } catch (error) {
        onNotify(
          error instanceof Error ? `Could not record the payment: ${error.message}` : 'Could not record the payment.',
          'amber',
        );
        return;
      }

      setPayments([saved, ...latestPayments]);
      const nextAmountPaid = currentReceived + amount;
      const fullyPaid = nextAmountPaid >= refreshedTarget.billed;
      const nextStatus: InvoiceStatus = fullyPaid ? 'paid' : 'partial';
      let invoiceSyncError: string | null = null;
      try {
        await onPersistPrimaryInvoicePayment(
          refreshedTarget.key,
          nextAmountPaid,
          nextStatus,
          fullyPaid ? paymentDate : undefined,
        );
      } catch (error) {
        invoiceSyncError = error instanceof Error ? error.message : 'Could not synchronize the invoice status.';
      }

      let historyRefreshError: string | null = null;
      try {
        setPayments(await listPayments(userId));
      } catch (error) {
        historyRefreshError = error instanceof Error ? error.message : 'Could not refresh payment history.';
      }
      setPaymentInvoice(null);
      if (invoiceSyncError || historyRefreshError) {
        const details = [
          invoiceSyncError ? `Invoice status was not synchronized: ${invoiceSyncError}` : '',
          historyRefreshError ? `Payment history could not be refreshed: ${historyRefreshError}` : '',
        ].filter(Boolean).join(' ');
        onNotify(`Payment was recorded successfully. ${details} The saved payment remains in this session.`, 'amber');
      } else {
        onNotify('Payment recorded and invoice balance updated.', 'success');
      }
    } catch (error) {
      onNotify(error instanceof Error ? error.message : 'Could not record this payment.', 'amber');
    } finally {
      paymentSubmissionRef.current = false;
      setSaving(false);
    }
  };

  const saveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!userId && !onRequireAuth()) return;
    if (!userId) return;
    if (loading || dataError !== null) return;
    setSaving(true);
    try {
      const saved = await saveBusinessProfile(userId, profile);
      setProfile(saved);
      setSavedBusinessType(saved.businessType);
      setSavedBusinessName(saved.businessName.trim());
      onChangeInvoice((previous) => ({
        ...previous,
        sender: {
          ...previous.sender,
          businessName: saved.businessName,
          logoBase64: saved.logoBase64,
          address: saved.address,
          gstin: saved.gstin,
          pan: saved.pan,
          bankDetails: saved.bankDetails,
          upiId: saved.upiId,
          state: saved.defaultState,
        },
        meta: { ...previous.meta, currency: saved.defaultCurrency },
        updatedAt: new Date().toISOString(),
      }));
      onNotify('Business profile saved.', 'success');
    } catch (error) {
      onNotify(error instanceof Error ? error.message : 'Could not save your business profile.', 'amber');
    } finally {
      setSaving(false);
    }
  };

  const handleLogoFile = (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > 1024 * 1024) {
      onNotify('Choose an image file smaller than 1 MB.', 'amber');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setProfile((current) => ({ ...current, logoBase64: reader.result as string }));
      else onNotify('Could not read the selected logo image.', 'amber');
    };
    reader.onerror = () => onNotify('Could not read the selected logo image.', 'amber');
    reader.readAsDataURL(file);
  };

  const resetExpenseForm = () => {
    setEditingExpense(null);
    setExpenseTitle('');
    setExpenseCategory('Software');
    setExpenseAmount('');
    setExpenseDate(todayIsoDate());
    setExpenseNotes('');
  };
  const submitExpense = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!userId && !onRequireAuth()) return;
    if (!userId) return;
    const amount = Number(expenseAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      onNotify('Expense amount must be greater than zero.', 'amber');
      return;
    }
    setSaving(true);
    try {
      const saved = await saveExpense(userId, {
        title: expenseTitle.trim(),
        category: expenseCategory,
        amount,
        expenseDate,
        notes: expenseNotes.trim(),
      }, editingExpense?.id);
      setExpenses((current) => [saved, ...current.filter((entry) => entry.id !== saved.id)]);
      resetExpenseForm();
      onNotify('Expense saved.', 'success');
    } catch (error) {
      onNotify(error instanceof Error ? error.message : 'Could not save the expense.', 'amber');
    } finally {
      setSaving(false);
    }
  };
  const removeExpense = async (expense: ExpenseRecord) => {
    if (!userId && !onRequireAuth()) return;
    if (!userId || !window.confirm(`Delete “${expense.title}”?`)) return;
    try {
      await deleteExpense(userId, expense.id);
      setExpenses((current) => current.filter((entry) => entry.id !== expense.id));
      onNotify('Expense deleted.', 'success');
    } catch (error) {
      onNotify(error instanceof Error ? error.message : 'Could not delete the expense.', 'amber');
    }
  };

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.12em] text-[#0F4C3A]">Business workspace</p>
          <h1 className="mt-1 font-display text-3xl font-semibold text-[#13221C]">Cashflow & Payments</h1>
          <p className="mt-2 text-sm text-slate-600">Track cash collected separately from invoices issued.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={exportInvoices} disabled={!exportsReady} title={loading ? 'Loading invoice data…' : dataError ?? undefined} className="btn-press inline-flex items-center gap-2 rounded-full border border-[#C8D6CE] bg-white px-4 py-2 text-sm font-semibold text-[#0F4C3A] disabled:cursor-not-allowed disabled:opacity-50"><Download className="h-4 w-4" />Invoices CSV</button>
          <button type="button" onClick={exportPayments} disabled={!exportsReady} title={loading ? 'Loading payment data…' : dataError ?? undefined} className="btn-press inline-flex items-center gap-2 rounded-full border border-[#C8D6CE] bg-white px-4 py-2 text-sm font-semibold text-[#0F4C3A] disabled:cursor-not-allowed disabled:opacity-50"><Download className="h-4 w-4" />Payments CSV</button>
          <button type="button" onClick={exportExpenses} disabled={!exportsReady} title={loading ? 'Loading expense data…' : dataError ?? undefined} className="btn-press inline-flex items-center gap-2 rounded-full border border-[#C8D6CE] bg-white px-4 py-2 text-sm font-semibold text-[#0F4C3A] disabled:cursor-not-allowed disabled:opacity-50"><Download className="h-4 w-4" />Expenses CSV</button>
        </div>
      </header>

      {!userId && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#C8D6CE] bg-white px-4 py-3">
          <p className="text-sm text-slate-600">Sign in to save expenses, business settings, and payment history to your account.</p>
          <button type="button" onClick={onRequireAuth} className="rounded-full bg-[#0F4C3A] px-4 py-2 text-sm font-semibold text-white">Sign in</button>
        </div>
      )}
      {dataError && <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"><span>{dataError}</span><button type="button" onClick={retryFinanceLoad} className="font-semibold underline">Retry loading</button></div>}
      {loading && <p role="status" className="mb-5 text-sm text-slate-600">Loading invoices, payments, expenses and business profile…</p>}

      {businessTypeStepVisible && (
        <section aria-labelledby="business-type-title" className="mb-6 rounded-2xl border border-[#C8D6CE] bg-white p-5 shadow-sm sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.12em] text-[#0F4C3A]">Personalize your workspace</p>
              <h2 id="business-type-title" className="mt-1 font-display text-2xl font-semibold text-[#13221C]">What best describes your business?</h2>
              <p className="mt-2 text-sm text-slate-600">Choose your business type so we can personalise your ZyroBill workspace.</p>
            </div>
            <span className="rounded-full border border-[#CFE5DA] bg-[#F4F8F5] px-3 py-1 text-xs font-semibold text-[#0B3B2E]">Step 1 of 5</span>
          </div>

          <div className="mt-5 grid gap-3 lg:grid-cols-3">
            {BUSINESS_TYPE_OPTIONS.map(({ value, title, description, examples, Icon }) => {
              const selected = selectedBusinessType === value;
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => {
                    setSelectedBusinessType(value);
                    setBusinessTypeError(null);
                  }}
                  className={`rounded-2xl border p-4 text-left transition-colors ${
                    selected
                      ? 'border-[#0F4C3A] bg-[#F4F8F5] ring-2 ring-[#0F4C3A]/15'
                      : 'border-[#C8D6CE] bg-white hover:border-[#0F4C3A]/45 hover:bg-[#F9FBF9]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${selected ? 'bg-[#0F4C3A] text-white' : 'bg-[#E6F2EC] text-[#0F4C3A]'}`}>
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span aria-hidden="true" className={`mt-1 flex h-5 w-5 items-center justify-center rounded-full border ${selected ? 'border-[#0F4C3A] bg-[#0F4C3A] text-white' : 'border-slate-300 bg-white'}`}>
                      {selected && <Check className="h-3.5 w-3.5" />}
                    </span>
                  </div>
                  <h3 className="mt-4 font-display text-base font-semibold leading-snug text-[#13221C]">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{description}</p>
                  <p className="mt-3 text-xs leading-relaxed text-slate-500"><span className="font-semibold text-slate-600">Examples:</span> {examples}</p>
                </button>
              );
            })}
          </div>

          {businessTypeError && <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{businessTypeError}</p>}
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <button type="button" onClick={() => { setBusinessTypeDismissed(true); setBusinessTypeError(null); }} className="rounded-full border border-[#C8D6CE] bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-[#F4F8F5]">Back to dashboard</button>
            <button type="button" onClick={() => void saveBusinessTypeSelection()} disabled={saving} className="rounded-full bg-[#0F4C3A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#093327] disabled:cursor-not-allowed disabled:opacity-50">{saving ? 'Saving…' : 'Continue'}</button>
          </div>
        </section>
      )}
      {userId && !loading && !dataError && savedBusinessType === null && businessTypeDismissed && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#C8D6CE] bg-white px-4 py-3">
          <p className="text-sm text-slate-600">Choose a business type to personalize your workspace shortcuts.</p>
          <button type="button" onClick={() => setBusinessTypeDismissed(false)} className="text-sm font-semibold text-[#0F4C3A] hover:underline">Choose business type</button>
        </div>
      )}

      <section aria-label="Getting started" className="mb-6 rounded-2xl border border-[#C8D6CE] bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#13221C]">
              {!onboardingDataReady ? (loading ? 'Loading setup progress' : 'Setup progress unavailable') : onboardingComplete ? 'Setup complete' : 'Get started'}
            </h2>
            <p className="text-sm text-slate-600">
              {!onboardingDataReady
                ? (loading ? 'Checking your saved profile, invoice, payment history and ledger acknowledgement…' : 'Retry loading your finance data to check saved onboarding progress.')
                : onboardingComplete ? 'Your cashflow workspace is ready. You can revisit any step or collapse this checklist.' : 'Complete the steps to set up your cashflow workspace.'}
            </p>
          </div>
          <div className="flex items-center gap-3">
            {onboardingDataReady
              ? <span className="text-sm font-semibold text-[#0F4C3A]">{steps.filter((step) => step.done).length} / {steps.length} complete</span>
              : <span role={loading ? 'status' : 'alert'} className="text-sm font-semibold text-slate-600">{loading ? 'Loading…' : 'Progress unavailable'}</span>}
            <button type="button" aria-expanded={!checklistCollapsed} onClick={() => setChecklistCollapsed((collapsed) => !collapsed)} className="rounded-full border border-[#C8D6CE] px-3 py-1.5 text-sm font-semibold text-[#0F4C3A] hover:bg-[#F4F8F5]">
              {checklistCollapsed ? 'Show checklist' : 'Collapse checklist'}
            </button>
          </div>
        </div>
        {!checklistCollapsed && onboardingDataReady && <ol className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {steps.map((step, index) => (
            <li key={step.label}>
              <button type="button" onClick={step.action} aria-current={step.active ? 'step' : undefined} className={`flex w-full items-center gap-3 rounded-xl border px-3 py-3 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F4C3A] ${step.active ? 'border-[#0F4C3A] bg-[#F4F8F5]' : step.done ? 'border-[#CFE5DA] bg-white hover:bg-[#F4F8F5]' : 'border-slate-200 bg-white hover:border-[#0F4C3A]/40 hover:bg-[#F9FBF9] active:bg-[#E6F2EC]'}`}>
                <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold ${step.done ? 'bg-[#0F4C3A] text-white' : 'bg-slate-100 text-slate-600'}`}>{step.done ? <Check className="h-4 w-4" /> : index + 1}</span>
                <span className="text-sm font-semibold text-[#13221C]">{step.label}</span>
              </button>
            </li>
          ))}
        </ol>}
      </section>

      {onboardingComplete && (
        <div role="status" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#CFE5DA] bg-[#F4F8F5] px-5 py-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0F4C3A] text-white"><Check className="h-5 w-5" /></span>
            <div>
              <p className="font-display text-lg font-semibold text-[#13221C]">Setup complete — your ZyroBill workspace is ready to use.</p>
              <p className="mt-1 text-sm text-slate-600">You can revisit any step, collapse this checklist, or return to it at any time.</p>
            </div>
          </div>
        </div>
      )}

      <nav className="mb-6 flex flex-wrap gap-2" aria-label="Finance views">
        {([
          ['overview', 'Overview'],
          ['payments', 'Record Payment'],
          ['ledger', 'Client Ledger'],
          ['expenses', 'Expenses'],
          ['profile', 'Business Profile'],
        ] as const).map(([id, label]) => (
          <button key={id} type="button" onClick={() => setTab(id)} aria-current={tab === id ? 'page' : undefined} className={`rounded-full border px-4 py-2 text-sm font-semibold ${tab === id ? 'border-[#0F4C3A] bg-[#0F4C3A] text-white' : 'border-[#C8D6CE] bg-white text-slate-700 hover:bg-[#E6F2EC]'}`}>{label}</button>
        ))}
      </nav>

      {tab === 'overview' && (
        <div className="space-y-6">
          {!loading && dataError === null && invoiceRows.length === 0 ? (
            <div className="surface-card rounded-2xl p-6 sm:p-8">
              <h2 className="font-display text-xl font-semibold text-[#13221C]">Your workspace is ready, but there are no invoices yet.</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">Create your first invoice to start tracking sales, payments and outstanding balances in your Client Ledger. You can still add a business profile and expenses first.</p>
              <button type="button" onClick={onNavigateToInvoice} className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#0F4C3A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#093327]"><FileText className="h-4 w-4" />Create Invoice</button>
            </div>
          ) : (
            currencyGroups.map((group) => (
              <section key={group.currency} aria-label={`${group.currency} cashflow`}>
                <h2 className="mb-3 font-display text-lg font-semibold text-[#13221C]">{group.currency} cashflow</h2>
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
                  {([
                    ['Total Invoiced', group.invoiced, 'Invoices issued, regardless of payment status.'],
                    ['Money Received', group.received, 'Recorded payments received.'],
                    ['Outstanding', group.outstanding, 'Unpaid invoice balances.'],
                    ['Expenses', group.expenses, group.currency === profile.defaultCurrency ? 'Business expenses in your default currency.' : 'Expenses are tracked in your business default currency.'],
                    ['Estimated Profit', group.profit, group.currency === profile.defaultCurrency ? 'Cash basis: Money Received minus Expenses. Not profit based on billed invoices.' : 'Available only in your business default currency because expenses are tracked there.'],
                  ] as const).map(([label, amount, hint]) => (
                    <article key={label} title={label === 'Estimated Profit' ? hint : undefined} className="surface-card rounded-2xl p-4">
                      <p className="text-sm font-semibold text-slate-600">{label}{label === 'Estimated Profit' && <span className="ml-1 cursor-help" aria-label={hint}>ⓘ</span>}</p>
                      <p className="mt-2 font-display text-2xl font-semibold tabular-nums text-[#13221C]">{amount === null ? '—' : formatCurrency(amount, group.currency)}</p>
                      <p className="mt-1 text-xs text-slate-500">{hint}</p>
                    </article>
                  ))}
                </div>
              </section>
            ))
          )}
          {businessTypeShortcuts.length > 0 && (
            <section aria-label="Personalized workspace shortcuts">
              <h2 className="mb-3 font-display text-lg font-semibold text-[#13221C]">Quick actions</h2>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {businessTypeShortcuts.map(({ label, Icon, action, badge }) => (
                  <button key={label} type="button" onClick={action} className="surface-card flex min-h-24 items-center gap-3 rounded-2xl p-4 text-left transition-colors hover:border-[#0F4C3A]/45 hover:bg-[#F9FBF9]">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E6F2EC] text-[#0F4C3A]"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold text-[#13221C]">{label}</span>
                      {badge && <span className="mt-1 inline-flex rounded-full border border-[#C8D6CE] bg-[#F4F8F5] px-2 py-0.5 text-xs font-medium text-slate-600">{badge}</span>}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}
          <section className="surface-card overflow-hidden rounded-2xl">
            <div className="flex items-center justify-between border-b border-[#C8D6CE] px-4 py-3">
              <h2 className="font-display text-lg font-semibold text-[#13221C]">Recent invoices</h2>
              <button type="button" onClick={openLedger} className="text-sm font-semibold text-[#0F4C3A] hover:underline">Open ledger</button>
            </div>
            <InvoiceTable rows={invoiceRows.slice(0, 6)} onRecordPayment={beginPayment} eligiblePaymentKeys={eligiblePaymentKeys} />
          </section>
        </div>
      )}

      {tab === 'payments' && (
        <section
          ref={paymentsSectionRef}
          id="cashflow-payment-section"
          tabIndex={-1}
          aria-labelledby="cashflow-payment-title"
          className="scroll-mt-24 space-y-5 outline-none"
        >
          <div className="surface-card rounded-2xl p-4 sm:p-5">
            <h2 id="cashflow-payment-title" className="font-display text-xl font-semibold text-[#13221C]">Record Payment</h2>
            <p className="mt-1 text-sm text-slate-600">Choose a saved invoice with an outstanding balance. Partial payments update the ledger immediately.</p>
          </div>
          {loading ? (
            <p role="status" className="surface-card rounded-2xl p-5 text-sm text-slate-600">Loading saved invoices and payment balances…</p>
          ) : dataError ? (
            <div role="alert" className="surface-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-5 text-sm text-red-800">
              <span>{dataError}</span>
              <button type="button" onClick={retryFinanceLoad} className="font-semibold underline">Retry loading</button>
            </div>
          ) : !userId ? (
            <div className="surface-card rounded-2xl p-5">
              <p className="text-sm text-slate-600">Sign in to record payments against saved invoices.</p>
              <button type="button" onClick={onRequireAuth} className="mt-3 rounded-full bg-[#0F4C3A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#093327]">Sign in</button>
            </div>
          ) : eligiblePaymentRows.length > 0 ? (
            <section aria-label="Eligible saved invoices" className="surface-card overflow-hidden rounded-2xl">
              <InvoiceTable rows={eligiblePaymentRows} onRecordPayment={beginPayment} eligiblePaymentKeys={eligiblePaymentKeys} />
            </section>
          ) : (
            <div className="surface-card rounded-2xl p-5">
              <p className="font-semibold text-[#13221C]">
                {persistedInvoiceRows.length === 0 ? 'No saved invoices are available yet.' : 'No saved invoices have an outstanding balance.'}
              </p>
              <p className="mt-1 text-sm text-slate-600">
                {persistedInvoiceRows.length === 0
                  ? 'Create and save an invoice before recording its payment.'
                  : 'Invoices with a remaining balance will appear here.'}
              </p>
              {persistedInvoiceRows.length === 0 ? (
                <button type="button" onClick={onNavigateToInvoice} className="mt-3 rounded-full bg-[#0F4C3A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#093327]">Create an invoice</button>
              ) : (
                <button type="button" onClick={openLedger} className="mt-3 rounded-full border border-[#C8D6CE] px-4 py-2 text-sm font-semibold text-[#0F4C3A] hover:bg-[#F4F8F5]">View Client Ledger</button>
              )}
            </div>
          )}
        </section>
      )}

      {tab === 'ledger' && (
        <section
          ref={ledgerSectionRef}
          id="cashflow-client-ledger"
          tabIndex={-1}
          aria-labelledby="client-ledger-title"
          className="scroll-mt-24 space-y-5 outline-none"
        >
          <div className="surface-card rounded-2xl p-4 sm:p-5">
            <h2 id="client-ledger-title" className="font-display text-xl font-semibold text-[#13221C]">Client Ledger</h2>
            <p className="mt-1 text-sm text-slate-600">Review invoices, payment history and remaining balances for each client.</p>
          </div>
          {loading ? (
            <p role="status" className="surface-card rounded-2xl p-5 text-sm text-slate-600">Loading invoices, payment history and balances…</p>
          ) : dataError ? (
            <div role="alert" className="surface-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-5 text-sm text-red-800">
              <span>{dataError}</span>
              <button type="button" onClick={retryFinanceLoad} className="font-semibold underline">Retry loading</button>
            </div>
          ) : (
            <>
          <section className="surface-card rounded-2xl p-4">
            <h2 className="mb-3 font-display text-lg font-semibold text-[#13221C]">Filter invoices</h2>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
              <label className="text-sm font-semibold text-slate-600">Search client / invoice #
                <input value={query} onChange={(event) => setQuery(event.target.value)} className="td-input mt-1" placeholder="Search" />
              </label>
              <label className="text-sm font-semibold text-slate-600">Invoice date from
                <input type="date" value={fromDate} onChange={(event) => setFromDate(event.target.value)} className="td-input mt-1" />
              </label>
              <label className="text-sm font-semibold text-slate-600">Invoice date to
                <input type="date" value={toDate} onChange={(event) => setToDate(event.target.value)} className="td-input mt-1" />
              </label>
              <label className="text-sm font-semibold text-slate-600">Status
                <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as FinanceStatus)} className="td-input mt-1">
                  <option value="all">All statuses</option>
                  <option value="draft">Draft</option><option value="sent">Sent</option><option value="partial">Partially Paid</option><option value="paid">Paid</option><option value="overdue">Overdue</option>
                </select>
              </label>
              <label className="text-sm font-semibold text-slate-600">Currency
                <select value={currencyFilter} onChange={(event) => setCurrencyFilter(event.target.value as CurrencyCode | 'all')} className="td-input mt-1">
                  <option value="all">All currencies</option>
                  {Object.values(CURRENCIES).map((currency) => <option key={currency.code} value={currency.code}>{currency.code}</option>)}
                </select>
              </label>
            </div>
          </section>
          {clientGroups.length === 0 ? (
            <section className="surface-card rounded-2xl">
              <EmptyState text={ledgerRows.length === 0 ? 'Your Client Ledger is empty. Create an invoice to start tracking balances and payments.' : 'No invoices match these filters.'} />
              {ledgerRows.length === 0 ? (
                <div className="pb-5 text-center">
                  <button type="button" onClick={onNavigateToInvoice} className="rounded-full bg-[#0F4C3A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#093327]">Create an invoice</button>
                </div>
              ) : (
                <div className="pb-5 text-center">
                  <button type="button" onClick={() => { setQuery(''); setFromDate(''); setToDate(''); setStatusFilter('all'); setCurrencyFilter('all'); }} className="rounded-full border border-[#C8D6CE] px-4 py-2 text-sm font-semibold text-[#0F4C3A] hover:bg-[#F4F8F5]">Clear filters</button>
                </div>
              )}
            </section>
          ) : clientGroups.map((group) => (
            <section key={group.key} className="surface-card overflow-hidden rounded-2xl">
              <div className="border-b border-[#C8D6CE] bg-[#E6F2EC]/60 px-4 py-3">
                <h2 className="font-display text-lg font-semibold text-[#13221C]">{group.label}</h2>
                <div className="mt-1 flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-600">
                  {Object.values(CURRENCIES).filter((currency) => group.rows.some((row) => row.currency === currency.code)).map(({ code }) => {
                    const rows = group.rows.filter((row) => row.currency === code);
                    return <span key={code}>{code} · Billed {formatCurrency(rows.reduce((sum, row) => sum + row.billed, 0), code)} · Received {formatCurrency(rows.reduce((sum, row) => sum + row.received, 0), code)} · Outstanding {formatCurrency(rows.reduce((sum, row) => sum + row.outstanding, 0), code)}</span>;
                  })}
                </div>
              </div>
              <InvoiceTable rows={group.rows} onRecordPayment={beginPayment} eligiblePaymentKeys={eligiblePaymentKeys} />
              <div className="border-t border-[#C8D6CE] px-4 py-3">
                <h3 className="mb-2 text-sm font-semibold text-[#13221C]">Payment history</h3>
                {payments.filter((payment) => group.rows.some((row) => row.key === payment.invoiceKey)).length === 0
                  ? <p className="text-sm text-slate-500">No recorded payments yet.</p>
                  : <div className="space-y-2">{payments.filter((payment) => group.rows.some((row) => row.key === payment.invoiceKey)).map((payment) => (
                    <div key={payment.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      <span className="text-slate-600">{formatDisplayDate(payment.paymentDate)} · {payment.invoiceNumber} · {payment.method}{payment.reference ? ` · ${payment.reference}` : ''}</span>
                      <span className="font-semibold tabular-nums text-[#13221C]">{formatCurrency(payment.amount, payment.currency)}</span>
                    </div>
                  ))}</div>}
              </div>
            </section>
          ))}
          <section aria-label="Ledger acknowledgement" className="surface-card rounded-2xl p-4">
            {profile.ledgerAcknowledgedAt ? (
              <p role="status" className="text-sm font-semibold text-[#0F4C3A]">Client Ledger review saved. You can reopen this checklist or revisit the ledger at any time.</p>
            ) : clientGroups.length > 0 || ledgerRows.length === 0 ? (
              <>
                <p className="text-sm text-slate-600">
                  {ledgerRows.length === 0
                    ? 'Confirm that you have reviewed the empty ledger. You can create an invoice later.'
                    : 'Acknowledge that you have reviewed the ledger and its outstanding balances.'}
                </p>
                {ledgerAcknowledgementError && <p role="alert" className="mt-3 text-sm text-red-700">{ledgerAcknowledgementError}</p>}
                <button type="button" onClick={() => void acknowledgeLedger()} disabled={saving} className="mt-3 rounded-full bg-[#0F4C3A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#093327] disabled:cursor-not-allowed disabled:opacity-50">
                  {saving ? 'Saving acknowledgement…' : ledgerRows.length === 0 ? 'Acknowledge empty ledger' : 'Acknowledge ledger review'}
                </button>
              </>
            ) : (
              <p className="text-sm text-slate-600">Clear the filters and review a ledger row before acknowledging this step.</p>
            )}
          </section>
            </>
          )}
        </section>
      )}

      {tab === 'expenses' && (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
          <form onSubmit={(event) => void submitExpense(event)} className="surface-card space-y-4 rounded-2xl p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-xl font-semibold text-[#13221C]">{editingExpense ? 'Edit expense' : 'Add expense'}</h2>
              {editingExpense && <button type="button" onClick={resetExpenseForm} className="text-sm font-semibold text-[#0F4C3A]">Cancel edit</button>}
            </div>
            <label className="td-label">Title<input required maxLength={120} value={expenseTitle} onChange={(event) => setExpenseTitle(event.target.value)} className="td-input mt-1" /></label>
            <label className="td-label">Category
              <select value={expenseCategory} onChange={(event) => setExpenseCategory(event.target.value)} className="td-input mt-1">
                {EXPENSE_CATEGORIES.map((category) => <option key={category}>{category}</option>)}
              </select>
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="td-label">Amount ({profile.defaultCurrency})<input required type="number" min="0.01" step="0.01" value={expenseAmount} onChange={(event) => setExpenseAmount(event.target.value)} className="td-input td-input-mono mt-1" /></label>
              <label className="td-label">Date<input required type="date" value={expenseDate} onChange={(event) => setExpenseDate(event.target.value)} className="td-input mt-1" /></label>
            </div>
            <label className="td-label">Notes<textarea rows={3} maxLength={1000} value={expenseNotes} onChange={(event) => setExpenseNotes(event.target.value)} className="td-input mt-1" /></label>
            <button disabled={saving} className="inline-flex items-center gap-2 rounded-full bg-[#0F4C3A] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"><Plus className="h-4 w-4" />{saving ? 'Saving…' : editingExpense ? 'Update expense' : 'Save expense'}</button>
          </form>
          <section className="surface-card overflow-hidden rounded-2xl">
            <div className="flex items-center justify-between border-b border-[#C8D6CE] px-4 py-3">
              <div><h2 className="font-display text-lg font-semibold text-[#13221C]">Expenses</h2><p className="text-sm text-slate-500">{formatCurrency(expenses.reduce((sum, expense) => sum + expense.amount, 0), profile.defaultCurrency)} total · {profile.defaultCurrency}</p></div>
              <button type="button" onClick={exportExpenses} disabled={!exportsReady} title={loading ? 'Loading expense data…' : dataError ?? undefined} className="inline-flex items-center gap-1 text-sm font-semibold text-[#0F4C3A] disabled:cursor-not-allowed disabled:opacity-50"><Download className="h-4 w-4" />CSV</button>
            </div>
            {expenses.length === 0 ? <EmptyState text="Your expenses will appear here." /> : (
              <ul className="divide-y divide-[#C8D6CE]">
                {expenses.map((expense) => (
                  <li key={expense.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-[#13221C]">{expense.title}<span className="ml-2 rounded-full bg-[#E6F2EC] px-2 py-0.5 text-xs font-medium text-[#0B3B2E]">{expense.category}</span></p>
                      <p className="text-sm text-slate-500">{formatDisplayDate(expense.expenseDate)}{expense.notes ? ` · ${expense.notes}` : ''}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <strong className="font-finance-semibold tabular-nums">{formatCurrency(expense.amount, profile.defaultCurrency)}</strong>
                      <button type="button" onClick={() => { setEditingExpense(expense); setExpenseTitle(expense.title); setExpenseCategory(expense.category); setExpenseAmount(String(expense.amount)); setExpenseDate(expense.expenseDate); setExpenseNotes(expense.notes); }} className="text-sm font-semibold text-[#0F4C3A]">Edit</button>
                      <button type="button" onClick={() => void removeExpense(expense)} aria-label={`Delete ${expense.title}`} className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-700"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {tab === 'profile' && (
        userId && !onboardingDataReady ? (
          <section className="surface-card max-w-4xl rounded-2xl p-5 sm:p-7">
            {loading ? (
              <p role="status" className="text-sm text-slate-600">Loading your saved business profile…</p>
            ) : (
              <div role="alert" className="flex flex-wrap items-center justify-between gap-3 text-sm text-red-800">
                <span>{dataError ?? 'Could not load your business profile.'}</span>
                <button type="button" onClick={retryFinanceLoad} className="font-semibold underline">Retry loading</button>
              </div>
            )}
          </section>
        ) : (
        <form ref={profileSectionRef} onSubmit={(event) => void saveProfile(event)} className="surface-card max-w-4xl space-y-5 rounded-2xl p-5 sm:p-7">
          <div><h2 className="font-display text-xl font-semibold text-[#13221C]">Business Profile</h2><p className="mt-1 text-sm text-slate-600">Used as the default sender details on your current invoice and future invoices.</p></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="td-label">Business type
              <select value={profile.businessType ?? ''} onChange={(event) => setProfile({ ...profile, businessType: (event.target.value || null) as BusinessType | null })} className="td-input mt-1">
                <option value="">Not selected</option>
                {BUSINESS_TYPE_OPTIONS.map(({ value, title }) => <option key={value} value={value}>{title}</option>)}
              </select>
            </label>
            <label className="td-label">Business name<input required value={profile.businessName} onChange={(event) => setProfile({ ...profile, businessName: event.target.value })} className="td-input mt-1" /></label>
            <label className="td-label">Logo<input type="file" accept="image/*" onChange={(event) => handleLogoFile(event.target.files?.[0])} className="td-input mt-1" />{profile.logoBase64 && <img src={profile.logoBase64} alt="Business logo preview" className="mt-2 h-12 max-w-40 object-contain" />}</label>
            <label className="td-label sm:col-span-2">Address<textarea rows={3} value={profile.address} onChange={(event) => setProfile({ ...profile, address: event.target.value })} className="td-input mt-1" /></label>
            <label className="td-label">GSTIN<input value={profile.gstin} onChange={(event) => setProfile({ ...profile, gstin: event.target.value.toUpperCase() })} className="td-input mt-1" /></label>
            <label className="td-label">PAN<input value={profile.pan} onChange={(event) => setProfile({ ...profile, pan: event.target.value.toUpperCase() })} className="td-input mt-1" /></label>
            <label className="td-label">Bank details<textarea rows={3} value={profile.bankDetails} onChange={(event) => setProfile({ ...profile, bankDetails: event.target.value })} className="td-input mt-1" /></label>
            <label className="td-label">UPI ID<input value={profile.upiId} onChange={(event) => setProfile({ ...profile, upiId: event.target.value })} className="td-input mt-1" /></label>
            <label className="td-label">Default State / UT
              <select value={profile.defaultState} onChange={(event) => setProfile({ ...profile, defaultState: event.target.value })} className="td-input mt-1">
                <option value="">Select a state or UT</option>
                {INDIAN_STATES.map((state) => <option key={state.code} value={state.name}>{state.name} ({state.type})</option>)}
              </select>
            </label>
            <label className="td-label">Default currency
              <select value={profile.defaultCurrency} onChange={(event) => setProfile({ ...profile, defaultCurrency: event.target.value as CurrencyCode })} className="td-input mt-1">
                {Object.values(CURRENCIES).map((currency) => <option key={currency.code} value={currency.code}>{currency.code} · {currency.name}</option>)}
              </select>
            </label>
          </div>
          <button disabled={saving} className="rounded-full bg-[#0F4C3A] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{saving ? 'Saving…' : 'Save Business Profile'}</button>
        </form>
        )
      )}

      {paymentInvoice && (
        <div className="no-print fixed inset-0 z-[60] flex items-center justify-center bg-[#0B3B2E]/50 p-4" role="presentation" onMouseDown={(event) => { if (!saving && event.target === event.currentTarget) setPaymentInvoice(null); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="record-payment-title" className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-2xl">
            <h2 id="record-payment-title" className="font-display text-xl font-semibold text-[#13221C]">Record Payment</h2>
            <p className="mt-1 text-sm text-slate-600">{paymentInvoice.invoiceNumber} · {paymentInvoice.clientLabel}</p>
            <p className="mt-2 text-sm font-semibold text-[#0F4C3A]">Remaining balance: {formatCurrency(paymentInvoice.outstanding, paymentInvoice.currency)}</p>
            <div className="mt-4 space-y-3">
              <label className="td-label">Amount<input autoFocus type="number" min="0.01" step="0.01" value={paymentAmount} onChange={(event) => setPaymentAmount(event.target.value)} disabled={saving} className="td-input td-input-mono mt-1" /></label>
              <label className="td-label">Date<input type="date" value={paymentDate} onChange={(event) => setPaymentDate(event.target.value)} disabled={saving} className="td-input mt-1" /></label>
              <label className="td-label">Method<select value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value as PaymentMethod)} disabled={saving} className="td-input mt-1">{PAYMENT_METHODS.map((method) => <option key={method}>{method}</option>)}</select></label>
              <label className="td-label">Reference (optional)<input maxLength={160} value={paymentReference} onChange={(event) => setPaymentReference(event.target.value)} disabled={saving} className="td-input mt-1" /></label>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setPaymentInvoice(null)} disabled={saving} className="rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-50">Cancel</button>
              <button type="button" disabled={saving} onClick={() => void recordPayment()} className="rounded-full bg-[#0F4C3A] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{saving ? 'Saving…' : 'Record payment'}</button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

function InvoiceTable({
  rows,
  onRecordPayment,
  eligiblePaymentKeys,
}: {
  rows: FinanceInvoiceRow[];
  onRecordPayment: (row: FinanceInvoiceRow) => void;
  eligiblePaymentKeys: ReadonlySet<string>;
}) {
  if (rows.length === 0) return <EmptyState text="No invoices yet. Create one in Invoice Studio to start the ledger." />;
  return (
    <>
      <p className="px-4 pt-3 text-xs text-slate-500 sm:hidden">
        Scroll sideways to see all invoice columns.
      </p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-sm">
        <thead className="bg-[#F4F8F5] text-xs uppercase tracking-wide text-slate-500">
          <tr><th className="px-4 py-3">Invoice / Client</th><th className="px-4 py-3">Date</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Invoiced</th><th className="px-4 py-3 text-right">Received</th><th className="px-4 py-3 text-right">Outstanding</th><th className="px-4 py-3"></th></tr>
        </thead>
        <tbody className="divide-y divide-[#C8D6CE]">
          {rows.map((row) => (
            <tr key={row.key}>
              <td className="px-4 py-3"><strong className="block text-[#13221C]">{row.invoiceNumber}</strong><span className="text-slate-500">{row.clientLabel}</span></td>
              <td className="px-4 py-3 text-slate-600">{formatDisplayDate(row.invoiceDate)}</td>
              <td className="px-4 py-3"><span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${statusClass(row.status)}`}>{statusLabel(row.status)}</span></td>
              <td className="px-4 py-3 text-right font-finance-medium tabular-nums">{formatCurrency(row.billed, row.currency)}</td>
              <td className="px-4 py-3 text-right font-finance-medium tabular-nums">{formatCurrency(row.received, row.currency)}</td>
              <td className="px-4 py-3 text-right font-finance-medium tabular-nums">{formatCurrency(row.outstanding, row.currency)}</td>
              <td className="px-4 py-3 text-right">{row.outstanding > 0 && eligiblePaymentKeys.has(row.key) && <button type="button" onClick={() => onRecordPayment(row)} className="inline-flex items-center gap-1 rounded-full border border-[#0F4C3A]/25 px-3 py-1.5 text-xs font-semibold text-[#0F4C3A] hover:bg-[#E6F2EC]"><Plus className="h-3.5 w-3.5" />Payment</button>}</td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </>
  );
}

function EmptyState({ text }: { text: string }) {
  return <div className="px-4 py-10 text-center"><FileText className="mx-auto h-7 w-7 text-slate-300" /><p className="mt-2 text-sm text-slate-500">{text}</p></div>;
}
