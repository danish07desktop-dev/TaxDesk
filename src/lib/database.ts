import type { CurrencyCode, InvoiceData, RateCalculatorInputs, SavedDraftSummary } from '../types/invoice';
import type { BusinessProfile, BusinessType, ExpenseRecord, PaymentRecord, PaymentMethod } from '../types/finance';
import { getSupabaseClient, getSupabaseConfigurationError } from './supabase';
import { normalizeInvoicePaymentFields } from '../utils/invoicePayments';

function requireSupabase() {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error(getSupabaseConfigurationError() ?? 'Supabase is unavailable.');
  }
  return client;
}

const PAYMENT_METHODS: PaymentMethod[] = ['Bank transfer', 'UPI', 'Cash', 'Card', 'Other'];

function isValidPaymentDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function mapPayment(value: unknown): PaymentRecord {
  if (!isRecord(value)
    || typeof value.id !== 'string'
    || typeof value.invoice_key !== 'string'
    || typeof value.invoice_number !== 'string'
    || typeof value.client_label !== 'string'
    || typeof value.currency !== 'string'
    || typeof value.amount !== 'number'
    || !Number.isFinite(value.amount)
    || value.amount <= 0
    || typeof value.payment_date !== 'string'
    || !isValidPaymentDate(value.payment_date)
    || typeof value.method !== 'string'
    || !PAYMENT_METHODS.includes(value.method as PaymentMethod)
    || typeof value.reference !== 'string') {
    throw new Error('A saved payment has an invalid format.');
  }
  return {
    id: value.id,
    invoiceKey: value.invoice_key,
    invoiceNumber: value.invoice_number,
    clientLabel: value.client_label,
    currency: value.currency as PaymentRecord['currency'],
    amount: value.amount,
    paymentDate: value.payment_date,
    method: value.method as PaymentMethod,
    reference: value.reference,
    ...(typeof value.idempotency_key === 'string' ? { idempotencyKey: value.idempotency_key } : {}),
  };
}

function mapExpense(value: unknown): ExpenseRecord {
  if (!isRecord(value)
    || typeof value.id !== 'string'
    || typeof value.title !== 'string'
    || typeof value.category !== 'string'
    || typeof value.amount !== 'number'
    || typeof value.expense_date !== 'string'
    || typeof value.notes !== 'string') {
    throw new Error('A saved expense has an invalid format.');
  }
  return {
    id: value.id,
    title: value.title,
    category: value.category,
    amount: value.amount,
    expenseDate: value.expense_date,
    notes: value.notes,
  };
}

function mapBusinessProfile(value: unknown): BusinessProfile {
  if (!isRecord(value)
    || (value.business_type !== null
      && value.business_type !== 'freelancer'
      && value.business_type !== 'small_business'
      && value.business_type !== 'agency')
    || (value.ledger_acknowledged_at !== null && typeof value.ledger_acknowledged_at !== 'string')
    || typeof value.business_name !== 'string'
    || typeof value.logo_base64 !== 'string'
    || typeof value.address !== 'string'
    || typeof value.gstin !== 'string'
    || typeof value.pan !== 'string'
    || typeof value.bank_details !== 'string'
    || typeof value.upi_id !== 'string'
    || typeof value.default_state !== 'string'
    || typeof value.default_currency !== 'string') {
    throw new Error('Your saved business profile has an invalid format.');
  }
  return {
    businessType: value.business_type as BusinessType | null,
    ledgerAcknowledgedAt: value.ledger_acknowledged_at as string | null,
    businessName: value.business_name,
    logoBase64: value.logo_base64,
    address: value.address,
    gstin: value.gstin,
    pan: value.pan,
    bankDetails: value.bank_details,
    upiId: value.upi_id,
    defaultState: value.default_state,
    defaultCurrency: value.default_currency as BusinessProfile['defaultCurrency'],
  };
}

export async function listPayments(userId: string): Promise<PaymentRecord[]> {
  const { data, error } = await requireSupabase()
    .from('payments')
    .select('id,invoice_key,invoice_number,client_label,currency,amount,payment_date,method,reference,idempotency_key')
    .eq('user_id', userId)
    .order('payment_date', { ascending: false });
  if (error) throw new Error(`Could not load your payments: ${error.message}`);
  return data.map(mapPayment);
}

export async function createPayment(
  userId: string,
  invoice: Pick<PaymentRecord, 'invoiceKey' | 'invoiceNumber' | 'clientLabel' | 'currency'>,
  payment: Omit<PaymentRecord, 'id' | 'invoiceKey' | 'invoiceNumber' | 'clientLabel' | 'currency'>,
): Promise<PaymentRecord> {
  if (!userId.trim()) throw new Error('Sign in before recording a payment.');
  if (!invoice.invoiceKey.trim()) throw new Error('A saved invoice is required to record a payment.');
  if (!Number.isFinite(payment.amount) || payment.amount <= 0) {
    throw new Error('Payment amount must be a positive number.');
  }
  if (!isValidPaymentDate(payment.paymentDate)) {
    throw new Error('Payment date must be a valid calendar date.');
  }
  if (!PAYMENT_METHODS.includes(payment.method)) {
    throw new Error('Select a valid payment method.');
  }
  if (typeof payment.reference !== 'string' || payment.reference.length > 160) {
    throw new Error('Payment reference must be 160 characters or fewer.');
  }

  const savedInvoice = await readCurrentInvoice(userId);
  if (!savedInvoice || savedInvoice.id !== invoice.invoiceKey) {
    throw new Error('Payments can only be recorded for your saved primary invoice.');
  }

const idempotencyKey = payment.idempotencyKey?.trim() || crypto.randomUUID();

  const { data, error } = await requireSupabase()
    .from('payments')
    .insert({
      user_id: userId,
      invoice_key: invoice.invoiceKey,
      invoice_number: invoice.invoiceNumber,
      client_label: invoice.clientLabel,
      currency: invoice.currency,
      amount: payment.amount,
      payment_date: payment.paymentDate,
      method: payment.method,
      reference: payment.reference,
      idempotency_key: idempotencyKey,
    })
    .select('id,invoice_key,invoice_number,client_label,currency,amount,payment_date,method,reference,idempotency_key')
    .single();

  if (error) {
    const errorCode = typeof (error as { code?: unknown }).code === 'string'
      ? (error as { code: string }).code
      : '';
    if (errorCode === '23505') {
      const { data: existing, error: existingError } = await requireSupabase()
        .from('payments')
        .select('id,invoice_key,invoice_number,client_label,currency,amount,payment_date,method,reference,idempotency_key')
        .eq('user_id', userId)
        .eq('idempotency_key', idempotencyKey)
        .maybeSingle();
      if (!existingError && existing) return mapPayment(existing);
    }
    throw new Error(`Could not save the payment: ${error.message}`);
  }
  return mapPayment(data);
}

export async function listExpenses(userId: string): Promise<ExpenseRecord[]> {
  const { data, error } = await requireSupabase()
    .from('expenses')
    .select('id,title,category,amount,expense_date,notes')
    .eq('user_id', userId)
    .order('expense_date', { ascending: false });
  if (error) throw new Error(`Could not load your expenses: ${error.message}`);
  return data.map(mapExpense);
}

export async function saveExpense(
  userId: string,
  expense: Omit<ExpenseRecord, 'id'>,
  id?: string,
): Promise<ExpenseRecord> {
  const client = requireSupabase();
  const values = {
    user_id: userId,
    title: expense.title,
    category: expense.category,
    amount: expense.amount,
    expense_date: expense.expenseDate,
    notes: expense.notes,
  };
  const result = id
    ? await client.from('expenses').update(values).eq('user_id', userId).eq('id', id)
      .select('id,title,category,amount,expense_date,notes').single()
    : await client.from('expenses').insert(values)
      .select('id,title,category,amount,expense_date,notes').single();
  if (result.error) throw new Error(`Could not save the expense: ${result.error.message}`);
  return mapExpense(result.data);
}

export async function deleteExpense(userId: string, expenseId: string): Promise<void> {
  const { error } = await requireSupabase().from('expenses')
    .delete().eq('user_id', userId).eq('id', expenseId);
  if (error) throw new Error(`Could not delete the expense: ${error.message}`);
}

export async function readBusinessProfile(userId: string): Promise<BusinessProfile | null> {
  const { data, error } = await requireSupabase().from('business_profiles')
    .select('business_type,ledger_acknowledged_at,business_name,logo_base64,address,gstin,pan,bank_details,upi_id,default_state,default_currency')
    .eq('user_id', userId).maybeSingle();
  if (error) throw new Error(`Could not load your business profile: ${error.message}`);
  return data ? mapBusinessProfile(data) : null;
}

export async function saveBusinessProfile(userId: string, profile: BusinessProfile): Promise<BusinessProfile> {
  const { data, error } = await requireSupabase().from('business_profiles')
    .upsert({
      user_id: userId,
      business_type: profile.businessType,
      ledger_acknowledged_at: profile.ledgerAcknowledgedAt,
      business_name: profile.businessName,
      logo_base64: profile.logoBase64,
      address: profile.address,
      gstin: profile.gstin,
      pan: profile.pan,
      bank_details: profile.bankDetails,
      upi_id: profile.upiId,
      default_state: profile.defaultState,
      default_currency: profile.defaultCurrency,
    }, { onConflict: 'user_id' })
    .select('business_type,ledger_acknowledged_at,business_name,logo_base64,address,gstin,pan,bank_details,upi_id,default_state,default_currency')
    .single();
  if (error) throw new Error(`Could not save your business profile: ${error.message}`);
  return mapBusinessProfile(data);
}

export async function acknowledgeLedgerVisit(userId: string): Promise<string> {
  const acknowledgedAt = new Date().toISOString();
  const client = requireSupabase();
  const { data, error } = await client.from('business_profiles')
    .update({ ledger_acknowledged_at: acknowledgedAt })
    .eq('user_id', userId)
    .select('ledger_acknowledged_at')
    .maybeSingle();
  if (error) throw new Error(`Could not save your ledger acknowledgement: ${error.message}`);
  if (data) {
    if (typeof data.ledger_acknowledged_at !== 'string') {
      throw new Error('The saved ledger acknowledgement has an invalid format.');
    }
    return data.ledger_acknowledged_at;
  }

  const { data: inserted, error: insertError } = await client.from('business_profiles')
    .insert({ user_id: userId, ledger_acknowledged_at: acknowledgedAt })
    .select('ledger_acknowledged_at')
    .single();
  if (insertError) throw new Error(`Could not save your ledger acknowledgement: ${insertError.message}`);
  if (typeof inserted.ledger_acknowledged_at !== 'string') {
    throw new Error('The saved ledger acknowledgement has an invalid format.');
  }
  return inserted.ledger_acknowledged_at;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const DRAFT_CURRENCIES: readonly CurrencyCode[] = [
  'INR',
  'USD',
  'EUR',
  'GBP',
  'AED',
  'SGD',
  'CAD',
  'AUD',
  'JPY',
  'CHF',
  'SAR',
];

function isDraftCurrency(value: unknown): value is CurrencyCode {
  return typeof value === 'string' && (DRAFT_CURRENCIES as readonly string[]).includes(value);
}

function parseInvoiceData(value: unknown): InvoiceData {
  if (
    !isRecord(value)
    || typeof value.id !== 'string'
    || !isRecord(value.sender)
    || !isRecord(value.client)
    || !isRecord(value.meta)
    || !Array.isArray(value.items)
    || !isRecord(value.tds)
  ) {
    throw new Error('The saved invoice has an invalid format.');
  }
  return normalizeInvoicePaymentFields(value as unknown as InvoiceData);
}

function isRateCalculatorInputs(value: unknown): value is RateCalculatorInputs {
  if (!isRecord(value)) return false;
  return [
    'desiredTakeHome',
    'billableHoursPerMonth',
    'monthlyExpenses',
    'taxBufferPercent',
    'tdsPercent',
    'hoursPerDay',
  ].every((key) => typeof value[key] === 'number' && Number.isFinite(value[key]));
}

function mapDraft(value: unknown): SavedDraftSummary {
  if (
    !isRecord(value)
    || typeof value.id !== 'string'
    || typeof value.invoice_number !== 'string'
    || typeof value.client_label !== 'string'
    || typeof value.net_payable !== 'number'
    || typeof value.currency !== 'string'
    || typeof value.updated_at !== 'string'
  ) {
    throw new Error('A saved draft has an invalid format.');
  }

  const data = parseInvoiceData(value.data);
  const status = value.status;
  if (status !== 'draft' && status !== 'sent' && status !== 'paid' && status !== 'overdue' && status !== 'partial') {
    throw new Error('A saved draft has an invalid status.');
  }
  if (typeof value.amount_paid !== 'number' || !Number.isFinite(value.amount_paid)) {
    throw new Error('A saved draft has an invalid amount paid.');
  }

  if (!isDraftCurrency(value.currency)) {
    throw new Error('A saved draft has an invalid currency.');
  }

  const amountPaid = Math.max(0, value.amount_paid);
  const advanceReceived = typeof value.advance_received === 'number' && Number.isFinite(value.advance_received)
    ? value.advance_received
    : data.advanceReceived;
  const dueDate = typeof value.due_date === 'string' ? value.due_date : '';
  const paidAt = typeof value.paid_at === 'string' ? value.paid_at : undefined;
  const lastRemindedAt = typeof value.last_reminded_at === 'string' ? value.last_reminded_at : undefined;
  if (typeof value.reminder_count !== 'number' || !Number.isInteger(value.reminder_count) || value.reminder_count < 0) {
    throw new Error('A saved draft has an invalid reminder count.');
  }
  const paymentData = normalizeInvoicePaymentFields({
    ...data,
    status,
    amountPaid,
    dueDate,
    ...(paidAt ? { paidAt } : {}),
    ...(lastRemindedAt ? { lastRemindedAt } : {}),
    reminderCount: value.reminder_count,
  });
  const normalizedAmountPaid = paymentData.amountPaid;

  return {
    id: value.id,
    invoiceNumber: value.invoice_number,
    clientLabel: value.client_label,
    status,
    amountPaid: normalizedAmountPaid,
    advanceReceived,
    dueDate,
    ...(paidAt ? { paidAt } : {}),
    ...(paymentData.lastRemindedAt ? { lastRemindedAt: paymentData.lastRemindedAt } : {}),
    reminderCount: paymentData.reminderCount,
    netPayable: value.net_payable,
    currency: value.currency,
    updatedAt: value.updated_at,
    data: paymentData,
  };
}

type DraftPayload = Omit<SavedDraftSummary, 'id'>;

function draftRow(userId: string, draft: DraftPayload, legacyId: string | null) {
  return {
    user_id: userId,
    invoice_number: draft.invoiceNumber,
    client_label: draft.clientLabel,
    status: draft.status || 'draft',
    amount_paid: draft.amountPaid,
    advance_received: draft.data.advanceReceived,
    due_date: draft.dueDate || null,
    paid_at: draft.paidAt || null,
    last_reminded_at: draft.lastRemindedAt || null,
    reminder_count: draft.reminderCount,
    recurring_enabled: draft.data.recurring.enabled,
    recurring_frequency: draft.data.recurring.frequency,
    recurring_next_run_date: draft.data.recurring.nextRunDate || null,
    recurring_auto_increment_number: draft.data.recurring.autoIncrementNumber,
    net_payable: draft.netPayable,
    currency: draft.currency,
    data: draft.data,
    ...(legacyId === null ? {} : { legacy_id: legacyId }),
  };
}

function invoiceTrackingColumns(invoice: InvoiceData) {
  return {
    recurring_enabled: invoice.recurring.enabled,
    recurring_frequency: invoice.recurring.frequency,
    recurring_next_run_date: invoice.recurring.nextRunDate || null,
    recurring_auto_increment_number: invoice.recurring.autoIncrementNumber,
    last_reminded_at: invoice.lastRemindedAt || null,
    reminder_count: invoice.reminderCount,
    advance_received: invoice.advanceReceived,
  };
}

export async function readCurrentInvoice(userId: string): Promise<InvoiceData | null> {
  const { data, error } = await requireSupabase()
    .from('invoices')
    .select('data')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) throw new Error(`Could not load your invoice: ${error.message}`);
  return data ? parseInvoiceData(data.data) : null;
}

export async function saveCurrentInvoice(userId: string, invoice: InvoiceData): Promise<InvoiceData> {
  const { data, error } = await requireSupabase()
    .from('invoices')
    .upsert({
      user_id: userId,
      data: invoice,
      status: invoice.status,
      amount_paid: invoice.amountPaid,
      due_date: invoice.dueDate || null,
      paid_at: invoice.paidAt || null,
      ...invoiceTrackingColumns(invoice),
    }, { onConflict: 'user_id' })
    .select('data')
    .single();

  if (error) throw new Error(`Could not save your invoice: ${error.message}`);
  return parseInvoiceData(data.data);
}

export async function listInvoiceDrafts(userId: string): Promise<SavedDraftSummary[]> {
  const { data, error } = await requireSupabase()
    .from('invoice_drafts')
    .select('id,invoice_number,client_label,status,amount_paid,advance_received,due_date,paid_at,last_reminded_at,reminder_count,net_payable,currency,data,updated_at')
    .eq('user_id', userId)
    .order('updated_at', { ascending: false });

  if (error) throw new Error(`Could not load your saved drafts: ${error.message}`);
  return data.map(mapDraft);
}

export async function readInvoiceDraft(userId: string, draftId: string): Promise<SavedDraftSummary | null> {
  const { data, error } = await requireSupabase()
    .from('invoice_drafts')
    .select('id,invoice_number,client_label,status,amount_paid,advance_received,due_date,paid_at,last_reminded_at,reminder_count,net_payable,currency,data,updated_at')
    .eq('user_id', userId)
    .eq('id', draftId)
    .maybeSingle();

  if (error) throw new Error(`Could not load the saved draft: ${error.message}`);
  return data ? mapDraft(data) : null;
}

export async function createInvoiceDraft(
  userId: string,
  draft: DraftPayload,
  legacyId: string | null = null
): Promise<SavedDraftSummary> {
  const client = requireSupabase();
  const payload = draftRow(userId, draft, legacyId);
  const result = legacyId
    ? await client
      .from('invoice_drafts')
      .upsert(payload, { onConflict: 'user_id,legacy_id' })
      .select('id,invoice_number,client_label,status,amount_paid,due_date,paid_at,last_reminded_at,reminder_count,net_payable,currency,data,updated_at')
      .single()
    : await client
      .from('invoice_drafts')
      .insert(payload)
      .select('id,invoice_number,client_label,status,amount_paid,due_date,paid_at,last_reminded_at,reminder_count,net_payable,currency,data,updated_at')
      .single();

  if (result.error) throw new Error(`Could not save the draft: ${result.error.message}`);
  return mapDraft(result.data);
}

export async function updateInvoiceDraft(
  userId: string,
  draftId: string,
  draft: DraftPayload
): Promise<SavedDraftSummary> {
  const { data, error } = await requireSupabase()
    .from('invoice_drafts')
    .update(draftRow(userId, draft, null))
    .eq('user_id', userId)
    .eq('id', draftId)
    .select('id,invoice_number,client_label,status,amount_paid,due_date,paid_at,last_reminded_at,reminder_count,net_payable,currency,data,updated_at')
    .maybeSingle();

  if (error) throw new Error(`Could not update the draft: ${error.message}`);
  if (!data) throw new Error('The saved draft no longer exists.');
  return mapDraft(data);
}

export async function deleteInvoiceDraft(userId: string, draftId: string): Promise<void> {
  const { error } = await requireSupabase()
    .from('invoice_drafts')
    .delete()
    .eq('user_id', userId)
    .eq('id', draftId);

  if (error) throw new Error(`Could not delete the draft: ${error.message}`);
}

export async function readRateCalculation(userId: string): Promise<RateCalculatorInputs | null> {
  const { data, error } = await requireSupabase()
    .from('rate_calculations')
    .select('inputs')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) throw new Error(`Could not load your saved rate calculation: ${error.message}`);
  if (!data) return null;
  if (!isRateCalculatorInputs(data.inputs)) {
    throw new Error('Your saved rate calculation has an invalid format.');
  }
  return data.inputs;
}

export async function createRateCalculation(
  userId: string,
  inputs: RateCalculatorInputs
): Promise<RateCalculatorInputs> {
  const { data, error } = await requireSupabase()
    .from('rate_calculations')
    .insert({ user_id: userId, inputs })
    .select('inputs')
    .single();

  if (error) throw new Error(`Could not create your saved rate calculation: ${error.message}`);
  if (!isRateCalculatorInputs(data.inputs)) throw new Error('The saved rate calculation has an invalid format.');
  return data.inputs;
}

export async function updateRateCalculation(
  userId: string,
  inputs: RateCalculatorInputs
): Promise<RateCalculatorInputs> {
  const { data, error } = await requireSupabase()
    .from('rate_calculations')
    .update({ inputs })
    .eq('user_id', userId)
    .select('inputs')
    .maybeSingle();

  if (error) throw new Error(`Could not update your saved rate calculation: ${error.message}`);
  if (!data) throw new Error('Your saved rate calculation no longer exists.');
  if (!isRateCalculatorInputs(data.inputs)) throw new Error('The saved rate calculation has an invalid format.');
  return data.inputs;
}

export async function saveRateCalculation(
  userId: string,
  inputs: RateCalculatorInputs
): Promise<RateCalculatorInputs> {
  const { data, error } = await requireSupabase()
    .from('rate_calculations')
    .upsert({ user_id: userId, inputs }, { onConflict: 'user_id' })
    .select('inputs')
    .single();

  if (error) throw new Error(`Could not save your rate calculation: ${error.message}`);
  if (!isRateCalculatorInputs(data.inputs)) throw new Error('The saved rate calculation has an invalid format.');
  return data.inputs;
}
