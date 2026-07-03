"use client"

import { useState, useEffect } from "react"
import { SubscriptionStatus } from "@/lib/constants/plan-constants"

interface SubscriptionData {
  plan: string
  planId: string
  status: string
  isTrialExpired: boolean
  trialEndDate: string | null
  daysUntilExpiry: number | null
  requiresPayment: boolean
  latestPayment: {
    amount: number
    currency: string
    billingCycle: string
    startDate: string
    endDate: string
  } | null
}

interface UseSubscriptionStatusReturn {
  subscription: SubscriptionData | null
  loading: boolean
  error: string | null
  refetch: () => Promise<void>
  isTrialExpired: boolean
  isTrialEndingSoon: boolean
  daysUntilExpiry: number | null
}

export function useSubscriptionStatus(): UseSubscriptionStatusReturn {
  const [subscription, setSubscription] = useState<SubscriptionData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchSubscriptionStatus = async () => {
    try {
      setLoading(true)
      setError(null)
      
      const response = await fetch('/api/subscription/status')
      const data = await response.json()

      if (data.success) {
        setSubscription(data.subscription)
      } else {
        setError(data.error || 'Failed to fetch subscription status')
      }
    } catch (err) {
      console.error('Error fetching subscription status:', err)
      setError('Failed to fetch subscription status')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchSubscriptionStatus()
  }, [])

  const isTrialExpired = subscription?.isTrialExpired || false
  const isTrialEndingSoon = subscription?.daysUntilExpiry !== null && 
                           subscription?.daysUntilExpiry !== undefined &&
                           subscription.daysUntilExpiry <= 7 && 
                           subscription.daysUntilExpiry > 0
  const daysUntilExpiry = subscription?.daysUntilExpiry ?? null

  return {
    subscription,
    loading,
    error,
    refetch: fetchSubscriptionStatus,
    isTrialExpired,
    isTrialEndingSoon,
    daysUntilExpiry
  }
}