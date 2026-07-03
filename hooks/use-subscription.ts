import { useState, useEffect } from "react"
import { useAuth } from "@/contexts/AuthContext"

interface SubscriptionStatus {
  isActive: boolean
  isExpired: boolean
  plan: string
  planId?: string
  status?: string
  billingCycle: string
  startDate: Date | null
  endDate: Date | null
  daysRemaining: number
  gracePeriodDays: number
  isTrialExpired?: boolean
  trialEndDate?: Date | null
  daysUntilExpiry?: number | null
  requiresPayment?: boolean
  latestPayment?: {
    amount: string
    currency: string
    billingCycle: string
    startDate: Date | null
    endDate: Date | null
  } | null
}

interface UsageLimits {
  maxUsers: number | null
  maxProjects: number | null
  storageLimit: string | null
}

interface UseSubscriptionReturn {
  subscription: SubscriptionStatus | null
  limits: UsageLimits | null
  loading: boolean
  error: string | null
  refetch: () => Promise<void>
  hasFeature: (feature: string) => boolean
  isOverLimit: (type: 'users' | 'projects', currentCount: number) => boolean
}

export function useSubscription(): UseSubscriptionReturn {
  const { user, isAuthenticated } = useAuth()
  const [subscription, setSubscription] = useState<SubscriptionStatus | null>(null)
  const [limits, setLimits] = useState<UsageLimits | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchSubscriptionStatus = async () => {
    if (!isAuthenticated || (!user?.company?.id)) {
      setLoading(false)
      return
    }

    try {
      setLoading(true)
      setError(null)

      const response = await fetch("/api/subscription/status")
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || "Failed to fetch subscription status")
      }

      setSubscription(data.subscription)
      setLimits(data.limits)
    } catch (error) {
      console.error("Error fetching subscription status:", error)
      setError(error instanceof Error ? error.message : "Failed to fetch subscription status")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchSubscriptionStatus()
  }, [isAuthenticated, user?.company?.id])

  const hasFeature = (feature: string): boolean => {
    if (!subscription) return false

    const featureAccess: { [plan: string]: string[] } = {
      "Starter": [
        "basic_projects",
        "basic_calculator",
        "basic_inventory",
        "email_support"
      ],
      "Professional": [
        "unlimited_projects",
        "advanced_calculator",
        "duct_planning",
        "full_inventory",
        "invoicing",
        "priority_support",
        "advanced_reporting",
        "multi_user"
      ],
      "Enterprise": [
        "unlimited_projects",
        "advanced_calculator",
        "duct_planning",
        "full_inventory",
        "invoicing",
        "worker_tracking",
        "geofencing",
        "mobile_app",
        "analytics",
        "integrations",
        "dedicated_support",
        "unlimited_users",
        "white_label"
      ]
    }

    const planFeatures = featureAccess[subscription.plan] || []
    return subscription.isActive && planFeatures.includes(feature)
  }

  const isOverLimit = (type: 'users' | 'projects', currentCount: number): boolean => {
    if (!limits) return false

    const limit = type === 'users' ? limits.maxUsers : limits.maxProjects
    return limit !== null && currentCount >= limit
  }

  return {
    subscription,
    limits,
    loading,
    error,
    refetch: fetchSubscriptionStatus,
    hasFeature,
    isOverLimit
  }
}
