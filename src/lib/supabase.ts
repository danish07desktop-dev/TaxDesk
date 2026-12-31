import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { UserPlan, UserProfile } from '../types/auth';

let supabaseClient: SupabaseClient | null = null;

export function getSupabaseConfigurationError(): string | null {
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
  const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();
  const missingKeys = [
    !supabaseUrl && 'VITE_SUPABASE_URL',
    !supabaseAnonKey && 'VITE_SUPABASE_ANON_KEY',
  ].filter((key): key is string => Boolean(key));

  if (!supabaseUrl || !supabaseAnonKey) {
    return `Add ${missingKeys.join(' and ')} to .env.local, then restart the app.`;
  }

  try {
    const url = new URL(supabaseUrl);
    const isLocalHost = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if (url.protocol !== 'https:' && !(url.protocol === 'http:' && isLocalHost)) {
      return 'VITE_SUPABASE_URL must use HTTPS (HTTP is allowed only for localhost).';
    }
  } catch {
    return 'VITE_SUPABASE_URL must be a valid URL.';
  }

  return null;
}

export function getSupabaseClient(): SupabaseClient | null {
  if (getSupabaseConfigurationError()) return null;

  if (!supabaseClient) {
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL.trim();
    const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY.trim();
    supabaseClient = createClient(
      supabaseUrl,
      supabaseAnonKey,
      {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      }
    );
  }

  return supabaseClient;
}

export async function fetchUserProfile(userId: string): Promise<UserProfile> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error(getSupabaseConfigurationError() ?? 'Supabase is unavailable.');
  }

  const { data, error } = await client
    .schema('public')
    .from('profiles')
    .select('id,email,plan,plan_status,valid_until')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    throw new Error(`Could not load your profile: ${error.message}`);
  }
  if (data === null) {
    throw new Error('No public.profiles row was found for this account.');
  }
  if (typeof data !== 'object') {
    throw new Error('The profile row has an invalid format.');
  }

  const row = data as Record<string, unknown>;
  if (
    typeof row.id !== 'string'
    || typeof row.email !== 'string'
    || !isUserPlan(row.plan)
    || !isPlanStatus(row.plan_status)
  ) {
    throw new Error('The profile row must include a valid id, email, plan, and plan_status.');
  }
  if (row.id !== userId) {
    throw new Error('The profile returned for this account has an unexpected id.');
  }

  return {
    id: row.id,
    email: row.email,
    plan: row.plan,
    plan_status: row.plan_status,
    valid_until: (row.valid_until as string | null) ?? null,
  };
}

function isUserPlan(value: unknown): value is UserPlan {
  return value === 'free' || value === 'pro' || value === 'business';
}

function isPlanStatus(value: unknown): value is 'active' | 'past_due' | 'canceled' | 'incomplete' {
  return value === 'active' || value === 'past_due' || value === 'canceled' || value === 'incomplete';
}
