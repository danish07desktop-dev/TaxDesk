export type UserPlan = 'free' | 'pro' | 'business';

export interface UserProfile {
  id: string;
  email: string;
  plan: UserPlan;
}
