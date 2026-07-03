// Plan duration constants - centralized management for free trial periods
export enum FreePlanDuration {
  BASIC_FREE_MONTHS = 4, // Default 4 months free for Basic plan (configurable by Super Admin)
  TRIAL_DAYS = 30, // 30 days trial for other plans
}

// Yearly billing discount — pay for YEARLY_PAID_MONTHS, get YEARLY_TOTAL_MONTHS access
export const YEARLY_FREE_MONTHS = 2
export const YEARLY_TOTAL_MONTHS = 12
export const YEARLY_PAID_MONTHS = YEARLY_TOTAL_MONTHS - YEARLY_FREE_MONTHS // 10

// Plan types
export enum PlanType {
  FREE = 'free',
  BASIC = 'basic',
  PROFESSIONAL = 'professional',
  ENTERPRISE = 'enterprise',
}

// Subscription status
export enum SubscriptionStatus {
  ACTIVE = 'Active',
  PENDING = 'Pending',
  EXPIRED = 'Expired',
  CANCELLED = 'Cancelled',
  FREE_TRIAL = 'Free Trial',
  TRIAL_EXPIRED = 'Trial Expired',
}

// Billing cycles
export enum BillingCycle {
  MONTHLY = 'Monthly',
  YEARLY = 'Yearly',
}

// System setting keys for Super Admin configuration
export enum SystemSettingKeys {
  BASIC_PLAN_FREE_MONTHS = 'basic_plan_free_months',
  BASIC_PLAN_FREE_TRIAL_DAYS = 'basic_plan_free_trial_days',
  BASIC_PLAN_PRICE_MONTHLY = 'basic_plan_price_monthly',
  BASIC_PLAN_PRICE_YEARLY = 'basic_plan_price_yearly',
}

export const PLAN_CONSTANTS = {
  FREE_BASIC_DURATION_MONTHS: FreePlanDuration.BASIC_FREE_MONTHS,
  TRIAL_DURATION_DAYS: FreePlanDuration.TRIAL_DAYS,
  DEFAULT_BASIC_FREE_MONTHS: 4, // Default value for Super Admin configuration
} as const;