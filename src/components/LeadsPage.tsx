import { startTransition, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Plus, Trash2, Edit2, ChevronRight, ArrowRight } from 'lucide-react';
import type { Lead, LeadPayload, LeadStage } from '../types/leads';
import type { AppRoute } from '../types/invoice';
import type { PendingAuthAction } from '../utils/pendingAuthAction';
import { BLANK_LEAD, LEAD_STAGES } from '../types/leads';
import { listLeads, createLead, updateLead, deleteLead } from '../lib/leads';
import { formatCurrency } from '../utils/formatters';

interface LeadsPageProps {
  onNavigate: (route: AppRoute) => void;
  onNotify: (text: string, tone?: 'success' | 'info' | 'tax' | 'amber') => void;
  onConvertLead: (lead: Pick<Lead, 'client_name' | 'company_name' | 'email' | 'phone'>) => void;
  userId: string | null;
  requireAuth: (action: PendingAuthAction['type'], payload?: unknown) => boolean;
  pendingAuthAction: PendingAuthAction | null;
  onClearPendingAuth: () => void;
}

const STAGE_COLORS: Record<LeadStage, string> = {
  New: 'bg-slate-100 text-slate-700 border-slate-200',
  Contacted: 'bg-[#E6F2EC] text-[#0B3B2E] border-[#0F4C3A]/20',
  'Proposal Sent': 'bg-[#CFE5DA] text-[#0B3B2E] border-[#CFE5DA]/30',
  Won: 'bg-[#0F4C3A] text-white',
  Lost: 'bg-slate-200 text-slate-600 border-slate-300',
};

export function LeadsPage({ onNavigate, onNotify, onConvertLead, userId, requireAuth, pendingAuthAction, onClearPendingAuth }: LeadsPageProps) {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<LeadPayload>(BLANK_LEAD);
  const [stageFilter, setStageFilter] = useState<LeadStage | 'all'>('all');
  const [leadsLoadedForUser, setLeadsLoadedForUser] = useState<string | null>(null);
  const pendingActionHandledRef = useRef<number | null>(null);

  const fetchLeads = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await listLeads(userId);
      setLeads(data);
      setLeadsLoadedForUser(userId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load leads.');
    } finally {
      setLeadsLoadedForUser(userId);
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    void listLeads(userId)
      .then((data) => {
        if (!active) return;
        setLeads(data);
        setError(null);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : 'Could not load leads.');
      })
      .finally(() => {
        if (active) setLeadsLoadedForUser(userId);
      });
    return () => { active = false; };
  }, [userId]);

  // Execute pending lead save/delete after sign-in restore
  useEffect(() => {
    if (!pendingAuthAction || pendingActionHandledRef.current === pendingAuthAction.timestamp || !userId) return;
    if (pendingAuthAction.type === 'save_lead') {
      const payload = pendingAuthAction.payload as Partial<LeadPayload> | undefined;
      if (!payload) return;
      pendingActionHandledRef.current = pendingAuthAction.timestamp;
      startTransition(() => {
        setForm({
          client_name: payload.client_name ?? '',
          company_name: payload.company_name ?? '',
          email: payload.email ?? '',
          phone: payload.phone ?? '',
          stage: payload.stage ?? 'New',
          estimated_value: payload.estimated_value ?? 0,
          follow_up_date: payload.follow_up_date ?? '',
          notes: payload.notes ?? '',
        });
      });
      onClearPendingAuth();
    } else if (pendingAuthAction.type === 'delete_lead') {
      const leadId = pendingAuthAction.payload as string | undefined;
      if (!leadId) return;
      pendingActionHandledRef.current = pendingAuthAction.timestamp;
      onClearPendingAuth();
      let active = true;
      void deleteLead(userId, leadId)
        .then(() => {
          if (!active) return;
          onNotify('Lead deleted.', 'info');
          void fetchLeads();
        })
        .catch((err: unknown) => {
          if (active) setError(err instanceof Error ? err.message : 'Could not delete the lead.');
        });
      return () => { active = false; };
    }
  }, [pendingAuthAction, userId, onClearPendingAuth, onNotify, fetchLeads]);

  const filteredLeads = useMemo(() => {
    if (stageFilter === 'all') return leads;
    return leads.filter((lead) => lead.stage === stageFilter);
  }, [leads, stageFilter]);
  const isLoading = loading || Boolean(userId && leadsLoadedForUser !== userId);

  const resetForm = useCallback(() => {
    setForm(BLANK_LEAD);
    setEditingId(null);
  }, []);

  const handleFormChange = (field: keyof LeadPayload, value: string | number) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireAuth('save_lead', form)) return;
    setLoading(true);
    try {
      if (editingId) {
        await updateLead(userId!, editingId, form);
        onNotify('Lead updated.', 'success');
      } else {
        await createLead(userId!, form);
        onNotify('Lead created.', 'success');
      }
      resetForm();
      await fetchLeads();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the lead.');
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (lead: Lead) => {
    setEditingId(lead.id);
    setForm({
      client_name: lead.client_name,
      company_name: lead.company_name,
      email: lead.email,
      phone: lead.phone,
      stage: lead.stage,
      estimated_value: lead.estimated_value,
      follow_up_date: lead.follow_up_date,
      notes: lead.notes,
    });
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this lead?')) return;
    if (!requireAuth('delete_lead', id)) return;
    setLoading(true);
    try {
      await deleteLead(userId!, id);
      onNotify('Lead deleted.', 'info');
      await fetchLeads();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete the lead.');
    } finally {
      setLoading(false);
    }
  };

  const handleConvert = (lead: Lead) => {
    onConvertLead({
      client_name: lead.client_name,
      company_name: lead.company_name,
      email: lead.email,
      phone: lead.phone,
    });
    onNavigate('/invoices');
  };

  return (
    <section className="readable-dense-ui no-print mx-auto max-w-[1400px] px-4 py-10 sm:px-6 lg:px-8 lg:py-12 animate-page-enter space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#0F4C3A]/20 bg-[#CFE5DA] px-3 py-1 font-body text-[10.5px] font-semibold uppercase tracking-wider text-[#0B3B2E] mb-2.5">
            <Plus className="h-3.5 w-3.5" />
            Lead Management
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-medium text-[#13221C]">
            Freelance Lead CRM
          </h1>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            Track prospects, manage follow-ups, and convert qualified leads into invoices.
          </p>
        </div>
        {error && (
          <div className="rounded-xl border border-[#0F4C3A]/25 bg-[#E6F2EC] px-3.5 py-3 text-sm text-[#0B3B2E]">
            {error}
          </div>
        )}
      </div>

      {/* Stage Filter Pills */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setStageFilter('all')}
          className={`btn-press rounded-full px-4 py-1.5 text-xs font-semibold border cursor-pointer ${
            stageFilter === 'all'
              ? 'bg-[#0F4C3A] text-white border-[#0F4C3A] shadow-xs'
              : 'bg-white text-slate-700 border-[#C8D6CE] hover:border-slate-900/25'
          }`}
        >
          All ({leads.length})
        </button>
        {LEAD_STAGES.map(({ value, label }) => {
          const count = leads.filter((l) => l.stage === value).length;
          const active = stageFilter === value;
          return (
            <button
              key={value}
              type="button"
              onClick={() => setStageFilter(value)}
              className={`btn-press rounded-full px-4 py-1.5 text-xs font-semibold border cursor-pointer ${
                active
                  ? STAGE_COLORS[value]
                  : 'bg-white text-slate-700 border-[#C8D6CE] hover:border-slate-900/25'
              }`}
            >
              {label} ({count})
            </button>
          );
        })}
      </div>

      {/* Lead List */}
      <div className="surface-card rounded-2xl overflow-hidden">
        {filteredLeads.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-semibold text-[#13221C]">
              {editingId ? 'No lead found.' : 'No leads yet.'}
            </p>
            {!editingId && (
              <p className="mt-1 text-xs text-slate-500">
                Add your first lead to get started.
              </p>
            )}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredLeads.map((lead) => (
              <div
                key={lead.id}
                className="p-4 sm:flex sm:items-center sm:justify-between gap-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-start gap-2 mb-1">
                    <h3 className="font-semibold text-[#13221C] text-sm">
                      {lead.client_name || 'Unnamed Client'}
                    </h3>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 font-body text-[9px] font-semibold ${STAGE_COLORS[lead.stage]}`}
                    >
                      {lead.stage}
                    </span>
                  </div>
                  {lead.company_name && (
                    <p className="text-xs text-slate-500 truncate max-w-[200px]">
                      {lead.company_name}
                    </p>
                  )}
                  <div className="mt-1.5 flex flex-wrap gap-3 text-xs text-slate-600">
                    {lead.email && (
                      <span className="flex items-center gap-1">
                        {lead.email}
                      </span>
                    )}
                    {lead.phone && (
                      <span className="flex items-center gap-1">
                        {lead.phone}
                      </span>
                    )}
                    {lead.follow_up_date && (
                      <span className="flex items-center gap-1">
                        Follow-up: {lead.follow_up_date}
                      </span>
                    )}
                    <span className="flex items-center gap-1 font-finance-medium tabular-nums">
                      {formatCurrency(lead.estimated_value, 'INR', 0)}
                    </span>
                  </div>
                  {lead.notes && (
                    <p className="mt-1.5 text-[10px] text-slate-600 italic truncate max-w-md">
                      {lead.notes}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleEdit(lead)}
                    className="rounded-lg p-2 text-slate-400 hover:bg-[#E6F2EC] hover:text-[#0F4C3A] cursor-pointer"
                    aria-label={`Edit ${lead.client_name}`}
                  >
                    <Edit2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleConvert(lead)}
                    className="rounded-lg p-2 border border-[#0F4C3A]/20 text-[#0F4C3A] hover:bg-[#E6F2EC] cursor-pointer"
                    aria-label={`Convert ${lead.client_name} to invoice`}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(lead.id)}
                    className="rounded-lg p-2 text-slate-400 hover:bg-[#E6F2EC] hover:text-[#0F4C3A] cursor-pointer"
                    aria-label={`Delete ${lead.client_name}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add / Edit Form */}
      <section className="surface-card rounded-2xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-[#13221C]">
            {editingId ? 'Edit Lead' : 'Add New Lead'}
          </h3>
          <button
            type="button"
            onClick={resetForm}
            className="text-xs font-semibold text-[#0F4C3A] hover:underline cursor-pointer"
          >
            Cancel
          </button>
        </div>
        <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="sm:col-span-2 lg:col-span-3">
            <label htmlFor="lead-client-name" className="td-label">Client Name</label>
            <input
              id="lead-client-name"
              type="text"
              value={form.client_name}
              onChange={(e) => handleFormChange('client_name', e.target.value)}
              placeholder="e.g., Priya Nair"
              className="td-input"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <label htmlFor="lead-company-name" className="td-label">Company</label>
            <input
              id="lead-company-name"
              type="text"
              value={form.company_name}
              onChange={(e) => handleFormChange('company_name', e.target.value)}
              placeholder="e.g., NovaStack Pvt Ltd"
              className="td-input"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <label htmlFor="lead-email" className="td-label">Email</label>
            <input
              id="lead-email"
              type="email"
              value={form.email}
              onChange={(e) => handleFormChange('email', e.target.value)}
              placeholder="you@studio.in"
              className="td-input"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <label htmlFor="lead-phone" className="td-label">Phone</label>
            <input
              id="lead-phone"
              type="tel"
              value={form.phone}
              onChange={(e) => handleFormChange('phone', e.target.value)}
              placeholder="+91 98765 43210"
              className="td-input"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <label htmlFor="lead-stage" className="td-label">Stage</label>
            <select
              id="lead-stage"
              value={form.stage}
              onChange={(e) => handleFormChange('stage', e.target.value as LeadStage)}
              className="td-input"
            >
              {LEAD_STAGES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <label htmlFor="lead-estimated-value" className="td-label">Estimated Value (₹)</label>
            <input
              id="lead-estimated-value"
              type="number"
              min="0"
              step="0.01"
              value={String(form.estimated_value)}
              onChange={(e) => handleFormChange('estimated_value', Number(e.target.value) || 0)}
              className="td-input td-input-mono font-finance-medium"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <label htmlFor="lead-follow-up-date" className="td-label">Follow-up Date</label>
            <input
              id="lead-follow-up-date"
              type="date"
              value={form.follow_up_date}
              onChange={(e) => handleFormChange('follow_up_date', e.target.value)}
              className="td-input"
            />
          </div>
          <div className="col-span-full">
            <label htmlFor="lead-notes" className="td-label">Notes</label>
            <textarea
              id="lead-notes"
              rows={2}
              value={form.notes}
              onChange={(e) => handleFormChange('notes', e.target.value)}
              placeholder="Next steps, source, etc."
              className="td-input resize-none"
            />
          </div>
          <div className="col-span-full flex justify-end">
            <button
              type="submit"
              disabled={isLoading}
              className="btn-press inline-flex items-center gap-2 rounded-full bg-[#0F4C3A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#093327] disabled:opacity-60"
            >
              {isLoading ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-transparent" /> : <ArrowRight className="h-4 w-4" />}
              {editingId ? 'Update Lead' : 'Save Lead'}
            </button>
          </div>
        </form>
      </section>
    </section>
  );
}
