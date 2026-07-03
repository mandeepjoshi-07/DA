"use client"

import React, { useState, useEffect } from "react"
import { useAuth } from "@/contexts/AuthContext"
import api from "@/lib/axios"

interface PlanDetails {
  id: string
  name: string
  displayName: string
  description: string
  features: string[]
  limitations: string[]
  monthlyPrice: number
  yearlyPrice: number
  yearlyDiscount: number
  currency: string
  isPopular: boolean
  maxUsers: number | null
  maxProjects: number | null
  storageLimit: string
  supportLevel: string
}

interface CurrentPlanData {
  plan: PlanDetails | null
  billingCycle: string
  status: string
  loading: boolean
  error: string | null
  subscription: any | null
}

export function useCurrentPlan(): CurrentPlanData {
  const { user }: any = useAuth()
  const [plan, setPlan] = useState<PlanDetails | null>(null)
  const [subscription, setSubscription] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Check if plan is expired based on Next Billing Date - same logic as billing page
  const isPlanExpired = React.useMemo(() => {
    if (!subscription?.nextBilling) return false
    const nextBillingDate = new Date(subscription.nextBilling)
    const currentDate = new Date()
    const expired = currentDate > nextBillingDate
    
    // Debug logging
  
    
    return expired
  }, [subscription?.nextBilling, subscription?.status])

  useEffect(() => {
    const fetchCurrentPlan = async () => {
      if (!user?.company) {
        setLoading(false)
        return
      }

      try {
        setLoading(true)
        setError(null)

        // First, get the current subscription from subscription_payments table
        const subscriptionResponse = await api.get('/api/subscription/current')
        const subscriptionData = subscriptionResponse.data

        if (!subscriptionData.success) {
          throw new Error(subscriptionData.error || 'Failed to fetch subscription')
        }

        const currentSubscription = subscriptionData.subscription
        setSubscription(currentSubscription)

        // Use planDetails from the subscription API response if available
        if (currentSubscription.planDetails) {
          const planDetails = currentSubscription.planDetails
          setPlan({
            id: planDetails.id,
            name: planDetails.id,
            displayName: planDetails.name,
            description: planDetails.description,
            features: planDetails.features || [],
            limitations: [], // Not provided in planDetails
            monthlyPrice: parseFloat(planDetails.monthlyPrice) || 0,
            yearlyPrice: parseFloat(planDetails.yearlyPrice) || 0,
            yearlyDiscount: 0, // Not provided in planDetails
            currency: planDetails.currency || currentSubscription.currency || 'USD',
            isPopular: planDetails.isPopular || false,
            maxUsers: planDetails.maxUsers,
            maxProjects: planDetails.maxProjects,
            storageLimit: planDetails.storageLimit || '',
            supportLevel: planDetails.supportLevel || 'email'
          })
        } else {
          // Fallback to fetching plans if planDetails not available
          // Build query parameters using user's phone number
          let queryParams = ''
          if (user?.phone) {
            queryParams = `?phone=${encodeURIComponent(user.phone)}`
          } else if (user?.company?.phone) {
            queryParams = `?phone=${encodeURIComponent(user.company.phone)}`
          } else {
            // Fallback to default if no phone number available
            queryParams = '?currency=USD'
          }

          const plansResponse = await api.get(`/api/plans${queryParams}`)
          const plansData = plansResponse.data

          if (plansData.success && plansData.plans) {
            // Find the plan details based on the planId from company or subscription
            const planId = user.company.planId || currentSubscription.planId
            const planName = currentSubscription.planName || user.company.subscriptionPlan

            // Handle Free plan case - use the Basic plan from database
            if (planName === "Free" || planName === "free") {
              // Find the Basic plan in the available plans (it should be there)
              const basicPlan = plansData.plans.find((p: any) =>
                p.planId === "cmgp2vsad0000lhwwqh9zo57o" ||
                p.name.toLowerCase() === "basic"
              )

              if (basicPlan) {
                setPlan({
                  ...basicPlan,
                  id: basicPlan.planId,
                  name: basicPlan.planId,
                  displayName: basicPlan.name,
                  description: basicPlan.description,
                  features: basicPlan.features || [],
                  limitations: basicPlan.limitations || [],
                  monthlyPrice: parseFloat(basicPlan.monthlyPrice) || 0,
                  yearlyPrice: parseFloat(basicPlan.yearlyPrice) || 0,
                  yearlyDiscount: basicPlan.yearlyDiscount || 0,
                  currency: currentSubscription.currency || 'USD',
                  isPopular: basicPlan.popular || false,
                  maxUsers: basicPlan.maxUsers,
                  maxProjects: basicPlan.maxProjects,
                  storageLimit: basicPlan.storageLimit || '',
                  supportLevel: basicPlan.supportLevel || 'email'
                })
              } else {
                // Fallback to mock plan if Basic plan not found
                setPlan({
                  id: "cmgp2vsad0000lhwwqh9zo57o",
                  name: "cmgp2vsad0000lhwwqh9zo57o",
                  displayName: "Basic",
                  description: "Perfect for small HVAC contractors getting started",
                  features: [],
                  limitations: [],
                  monthlyPrice: 0,
                  yearlyPrice: 0,
                  yearlyDiscount: 0,
                  currency: currentSubscription.currency || 'USD',
                  isPopular: false,
                  maxUsers: null,
                  maxProjects: null,
                  storageLimit: '',
                  supportLevel: 'email'
                })
              }
            } else {
              const currentPlan = plansData.plans.find((p: any) =>
                // p.planId === null && p.planName == "Free" ? p :
                // Match by plan ID if active
                p.planId === planId || // Match by actual plan ID
                p.planId === planName.toLowerCase() || // Fallback to name matching
                p.name.toLowerCase() === planName.toLowerCase()
              )

              if (currentPlan) {
                setPlan({
                  id: currentPlan.planId,
                  name: currentPlan.planId,
                  displayName: currentPlan.name,
                  description: currentPlan.description,
                  features: currentPlan.features || [],
                  limitations: currentPlan.limitations || [],
                  monthlyPrice: parseFloat(currentPlan.monthlyPrice) || 0,
                  yearlyPrice: parseFloat(currentPlan.yearlyPrice) || 0,
                  yearlyDiscount: currentPlan.yearlyDiscount || 0,
                  currency: currentSubscription.currency || 'USD',
                  isPopular: currentPlan.popular || false,
                  maxUsers: currentPlan.maxUsers,
                  maxProjects: currentPlan.maxProjects,
                  storageLimit: currentPlan.storageLimit || '',
                  supportLevel: currentPlan.supportLevel || 'email'
                })
              } else {
                setError(`Plan "${planName}" not found in available plans`)
              }
            }
          } else {
            setError('Failed to fetch plan details')
          }
        }
      } catch (err) {
        console.error('Error fetching current plan:', err)
        setError('Failed to load current plan')
        // Error toast is handled by axios interceptor
      } finally {
        setLoading(false)
      }
    }

    fetchCurrentPlan()
  }, [user?.company])

  // Determine the actual status based on expiry logic
  const actualStatus = React.useMemo(() => {
    // If we have subscription data, use expiry logic
    if (subscription?.nextBilling) {
      return isPlanExpired ? 'Expired' : 'Active'
    }
    // Fallback to stored status, but normalize the case
    const fallbackStatus = subscription?.status || user?.company?.status || 'Active'
    // Normalize status to proper case
    if (fallbackStatus.toLowerCase() === 'expired') return 'Expired'
    if (fallbackStatus.toLowerCase() === 'active') return 'Active'
    if (fallbackStatus.toLowerCase() === 'pending') return 'Pending'
    return fallbackStatus
  }, [isPlanExpired, subscription?.status, subscription?.nextBilling, user?.company?.status])

  return {
    plan,
    billingCycle: subscription?.billingCycle || user?.company?.billingCycle || 'Monthly',
    status: actualStatus,
    subscription,
    loading,
    error
  }
}
