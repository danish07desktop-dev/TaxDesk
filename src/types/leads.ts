export type LeadStage = 'New' | 'Contacted' | 'Proposal Sent' | 'Won' | 'Lost';

export interface Lead {
  id: string;
  user_id: string;
  client_name: string;
  company_name: string;
  email: string;
  phone: string;
  stage: LeadStage;
  estimated_value: number;
  follow_up_date: string;
  notes: string;
  converted_invoice_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface LeadPayload {
  client_name: string;
  company_name: string;
  email: string;
  phone: string;
  stage: LeadStage;
  estimated_value: number;
  follow_up_date: string;
  notes: string;
}

export interface BlankLead {
  client_name: string;
  company_name: string;
  email: string;
  phone: string;
  stage: LeadStage;
  estimated_value: number;
  follow_up_date: string;
  notes: string;
}

export const BLANK_LEAD: BlankLead = {
  client_name: '',
  company_name: '',
  email: '',
  phone: '',
  stage: 'New',
  estimated_value: 0,
  follow_up_date: '',
  notes: '',
};

export const LEAD_STAGES: Array<{ value: LeadStage; label: string }> = [
  { value: 'New', label: 'New' },
  { value: 'Contacted', label: 'Contacted' },
  { value: 'Proposal Sent', label: 'Proposal Sent' },
  { value: 'Won', label: 'Won' },
  { value: 'Lost', label: 'Lost' },
];
