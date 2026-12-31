export type UserPlan = 'free' | 'pro' | 'business';

export interface UserProfile {
  id: string;
  email: string;
  plan: UserPlan;
  plan_status: 'active' | 'past_due' | 'canceled' | 'incomplete';
  valid_until: string | null;
}
