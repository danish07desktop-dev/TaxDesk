import { useMemo } from 'react';
import type { UserProfile } from '../types/auth';

export type Plan = 'free' | 'pro';

export interface PlanState {
  plan: Plan;
  isPro: boolean;
  isProActive: boolean;
  usingLocalPlanOverride: boolean;
}

export function usePlan(accountPlan: UserProfile | null): PlanState {
  return useMemo(() => {
    const usingLocalPlanOverride = !accountPlan && import.meta.env.DEV;
    const localPlan: Plan = usingLocalPlanOverride && import.meta.env.VITE_DEV_PLAN === 'pro'
      ? 'pro'
      : 'free';
    const plan: Plan = accountPlan?.plan === 'pro' || accountPlan?.plan === 'business'
      ? 'pro'
      : accountPlan?.plan === 'free'
        ? 'free'
        : localPlan;

    const now = new Date();
    const validUntil = accountPlan?.valid_until ? new Date(accountPlan.valid_until) : null;
    const isProActive = plan === 'pro'
      && accountPlan?.plan_status === 'active'
      && (validUntil === null || validUntil > now);

    return { plan, isPro: plan === 'pro', isProActive, usingLocalPlanOverride };
  }, [accountPlan]);
}

export function isProActive(profile: UserProfile | null): boolean {
  if (!profile) return false;
  if (profile.plan !== 'pro' && profile.plan !== 'business') return false;
  if (profile.plan_status !== 'active') return false;
  if (profile.valid_until) {
    const validUntil = new Date(profile.valid_until);
    if (validUntil <= new Date()) return false;
  }
  return true;
}
