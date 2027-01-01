import { useMemo } from 'react';
import type { UserProfile } from '../types/auth';

export type Plan = 'free' | 'pro';

export interface PlanState {
  plan: Plan;
  isPro: boolean;
  isProActive: boolean;
  usingLocalPlanOverride: boolean;
}

export function isSubscriptionActive(profile: UserProfile | null, now: Date): boolean {
  if (!profile) return false;
  if (profile.plan !== 'pro' && profile.plan !== 'business') return false;
  if (profile.plan_status !== 'active') return false;
  if (profile.valid_until) {
    const validUntil = new Date(profile.valid_until);
    if (!Number.isFinite(validUntil.getTime())) return false;
    if (validUntil <= now) return false;
  }
  return true;
}

export function usePlan(accountPlan: UserProfile | null): PlanState {
  return useMemo(() => {
    const now = new Date();
    const usingLocalPlanOverride = !accountPlan
      && import.meta.env.DEV
      && import.meta.env.VITE_DEV_PLAN === 'pro';
    const isProActive = usingLocalPlanOverride || isSubscriptionActive(accountPlan, now);
    const plan: Plan = isProActive ? 'pro' : 'free';

    return { plan, isPro: isProActive, isProActive, usingLocalPlanOverride };
  }, [accountPlan]);
}

export function isProActive(profile: UserProfile | null): boolean {
  return isSubscriptionActive(profile, new Date());
}
