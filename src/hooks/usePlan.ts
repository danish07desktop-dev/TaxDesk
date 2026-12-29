import { useMemo } from 'react';
import type { UserPlan } from '../types/auth';

export type Plan = 'free' | 'pro';

export interface PlanState {
  plan: Plan;
  isPro: boolean;
  usingLocalPlanOverride: boolean;
}

export function usePlan(accountPlan: UserPlan | null): PlanState {
  return useMemo(() => {
    const usingLocalPlanOverride = !accountPlan && import.meta.env.DEV;
    const localPlan: Plan = usingLocalPlanOverride && import.meta.env.VITE_DEV_PLAN === 'pro'
      ? 'pro'
      : 'free';
    const plan: Plan = accountPlan === 'pro' || accountPlan === 'business'
      ? 'pro'
      : accountPlan === 'free'
        ? 'free'
        : localPlan;

    return { plan, isPro: plan === 'pro', usingLocalPlanOverride };
  }, [accountPlan]);
}
