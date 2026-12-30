import type { Lead, LeadPayload, LeadStage } from '../types/leads';
import { getSupabaseClient, getSupabaseConfigurationError } from './supabase';

function requireSupabase() {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error(getSupabaseConfigurationError() ?? 'Supabase is unavailable.');
  }
  return client;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isLeadStage(value: unknown): value is LeadStage {
  return (
    typeof value === 'string'
    && (value === 'New' || value === 'Contacted' || value === 'Proposal Sent' || value === 'Won' || value === 'Lost')
  );
}

function parseLead(value: unknown): Lead {
  if (
    !isRecord(value)
    || typeof value.id !== 'string'
    || typeof value.user_id !== 'string'
    || typeof value.client_name !== 'string'
    || typeof value.company_name !== 'string'
    || typeof value.email !== 'string'
    || typeof value.phone !== 'string'
    || !isLeadStage(value.stage)
    || typeof value.estimated_value !== 'number'
    || typeof value.notes !== 'string'
    || typeof value.created_at !== 'string'
    || typeof value.updated_at !== 'string'
  ) {
    throw new Error('The saved lead has an invalid format.');
  }

  const follow_up_date = typeof value.follow_up_date === 'string' ? value.follow_up_date : '';
  const converted_invoice_id =
    typeof value.converted_invoice_id === 'string' ? value.converted_invoice_id : null;

  return {
    id: value.id,
    user_id: value.user_id,
    client_name: value.client_name,
    company_name: value.company_name,
    email: value.email,
    phone: value.phone,
    stage: value.stage,
    estimated_value: value.estimated_value,
    follow_up_date,
    notes: value.notes,
    converted_invoice_id,
    created_at: value.created_at,
    updated_at: value.updated_at,
  };
}

export async function listLeads(userId: string): Promise<Lead[]> {
  const { data, error } = await requireSupabase()
    .from('leads')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw new Error(`Could not load your leads: ${error.message}`);
  return (data ?? []).map(parseLead);
}

export async function createLead(userId: string, lead: LeadPayload): Promise<Lead> {
  const { data, error } = await requireSupabase()
    .from('leads')
    .insert({
      user_id: userId,
      client_name: lead.client_name,
      company_name: lead.company_name,
      email: lead.email,
      phone: lead.phone,
      stage: lead.stage,
      estimated_value: lead.estimated_value,
      follow_up_date: lead.follow_up_date || null,
      notes: lead.notes,
    })
    .select('*')
    .single();

  if (error) throw new Error(`Could not create the lead: ${error.message}`);
  return parseLead(data);
}

export async function updateLead(userId: string, leadId: string, lead: LeadPayload): Promise<Lead> {
  const { data, error } = await requireSupabase()
    .from('leads')
    .update({
      client_name: lead.client_name,
      company_name: lead.company_name,
      email: lead.email,
      phone: lead.phone,
      stage: lead.stage,
      estimated_value: lead.estimated_value,
      follow_up_date: lead.follow_up_date || null,
      notes: lead.notes,
    })
    .eq('user_id', userId)
    .eq('id', leadId)
    .select('*')
    .single();

  if (error) throw new Error(`Could not update the lead: ${error.message}`);
  if (!data) throw new Error('The lead no longer exists.');
  return parseLead(data);
}

export async function deleteLead(userId: string, leadId: string): Promise<void> {
  const { error } = await requireSupabase()
    .from('leads')
    .delete()
    .eq('user_id', userId)
    .eq('id', leadId);

  if (error) throw new Error(`Could not delete the lead: ${error.message}`);
}
