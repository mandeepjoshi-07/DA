// Plan management constants
export const MAX_PLANS = 6

// Plan types for validation
export type PlanType = "starter" | "professional" | "enterprise" | "custom"

// Default plan configurations
export const DEFAULT_PLANS = {
  starter: {
    name: "starter",
    displayName: "Starter",
    description: "Perfect for small businesses getting started",
    price: 0,
    currency: "USD",
    billingCycle: "monthly" as const,
    isActive: true,
    sortOrder: 1,
  },
  professional: {
    name: "professional", 
    displayName: "Professional",
    description: "Ideal for growing businesses with advanced needs",
    price: 100,
    currency: "USD",
    billingCycle: "monthly" as const,
    isActive: true,
    sortOrder: 2,
  },
  enterprise: {
    name: "enterprise",
    displayName: "Enterprise", 
    description: "Complete solution for large organizations",
    price: 200,
    currency: "USD",
    billingCycle: "monthly" as const,
    isActive: true,
    sortOrder: 3,
  },
} as const

