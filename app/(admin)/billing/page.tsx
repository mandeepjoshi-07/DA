"use client"

import React, { useState, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"

import { toast } from "sonner"

// Razorpay type declaration
declare global {
  interface Window {
    Razorpay: any;
  }
}
import { YEARLY_FREE_MONTHS, YEARLY_PAID_MONTHS } from "@/lib/constants/plan-constants"
import { useFormValidation } from "@/hooks/use-form-validation"
import { useCurrentPlan } from "@/hooks/use-current-plan"
import { useSubscription } from "@/hooks/use-subscription"
import { useFormatting } from "@/lib/hooks/use-formatting"
import { getCurrencySymbol } from "@/lib/utils/currency-utils"
import { useAuth } from "@/contexts/AuthContext"
import { loadRazorpayScript, isRazorpayLoaded, getRazorpay, clearRazorpayCache } from "@/lib/razorpay-script"
import api from "@/lib/axios"
import {
  billingService,
} from "@/lib/services/billing.service"
import {
  supportTicketSchema,
  type SupportTicketFormData
} from "@/lib/validations/billing.validation"
import {
  Receipt,
  Download,
  Plus,
  Calendar,
  AlertCircle,
  AlertTriangle,
  CheckCircle,
  Clock,
  Building2,
  User,
  RefreshCw,
  X,
  Check
} from "lucide-react"

export default function BillingPage() {
  const { user, refreshUser } = useAuth()
  const [activeTab, setActiveTab] = useState("overview")
  const [isLoading, setIsLoading] = useState(false)
  const [loadingPlanId, setLoadingPlanId] = useState<string | null>(null)
  const [isRazorpayConfigLoading, setIsRazorpayConfigLoading] = useState(true)
  const [showSupportDialog, setShowSupportDialog] = useState(false)
  const [billingCycle, setBillingCycle] = useState<"monthly" | "yearly">("monthly")
  const [checkoutSummary, setCheckoutSummary] = useState<{
    plan: any
    basePrice: number
    gst: number
    total: number
    currency: string
    cycle: string
  } | null>(null)


  // Coupon states
  const [couponStates, setCouponStates] = useState<Record<string, {
    couponCode: string
    appliedCoupon: any
    couponError: string | null
    isValidatingCoupon: boolean
  }>>({})

  // Get current plan data
  const { plan: currentPlan, billingCycle: currentBillingCycle, status: planStatus, subscription: currentSubscription, loading: planLoading, error: planError } = useCurrentPlan() as any;

  // Get subscription status — latestPayment has the actual paid amount/cycle from DB (ordered by endDate DESC)
  const { subscription: subscriptionStatus } = useSubscription()

  // Sync billing cycle tab — latestPayment.billingCycle (endDate DESC) takes priority over currentBillingCycle
  useEffect(() => {
    const cycle = subscriptionStatus?.latestPayment?.billingCycle || currentBillingCycle
    if (!cycle) return
    if (cycle.toLowerCase() === 'yearly' || cycle.toLowerCase() === 'annual') {
      setBillingCycle('yearly')
    } else if (cycle.toLowerCase() === 'monthly') {
      setBillingCycle('monthly')
    }
  }, [subscriptionStatus?.latestPayment?.billingCycle, currentBillingCycle])

  // Use the status from the hook to determine if plan is expired
  const isPlanExpired = planStatus === 'Expired'


  // Form validation hooks
  const supportValidation = useFormValidation<SupportTicketFormData>()

  // Helper function to update coupon state for a specific plan
  const updateCouponState = (planId: string, updates: Partial<{
    couponCode: string
    appliedCoupon: any
    couponError: string | null
    isValidatingCoupon: boolean
  }>) => {
    setCouponStates(prev => ({
      ...prev,
      [planId]: {
        ...prev[planId],
        couponCode: prev[planId]?.couponCode || "",
        appliedCoupon: prev[planId]?.appliedCoupon || null,
        couponError: prev[planId]?.couponError || null,
        isValidatingCoupon: prev[planId]?.isValidatingCoupon || false,
        ...updates
      }
    }))
  }

  // Get coupon state for a specific plan
  const getCouponState = (planId: string) => {
    return couponStates[planId] || {
      couponCode: "",
      appliedCoupon: null,
      couponError: null,
      isValidatingCoupon: false
    }
  }

  // Validate coupon code - same as pricing page
  const validateCoupon = async (code: string, plan: any) => {
    if (!code.trim()) {
      updateCouponState(plan.planId, { couponError: "Please enter a coupon code" })
      return
    }

    // Check if any other plan already has a coupon applied
    const hasOtherCoupon = Object.keys(couponStates).some(planId =>
      planId !== plan.planId && couponStates[planId]?.appliedCoupon
    )

    if (hasOtherCoupon) {
      updateCouponState(plan.planId, {
        couponError: "Only one coupon can be applied at a time. Please remove the existing coupon first.",
        isValidatingCoupon: false
      })
      return
    }

    updateCouponState(plan.planId, { isValidatingCoupon: true, couponError: null })

    try {
      const response = await api.post("/api/coupons/validate", {
        code: code.trim().toUpperCase(), // Make case-insensitive
        orderAmount: plan.monthlyPrice || 0,
      })

      const data = response.data

      if (data.success) {
        // Clear any existing coupons from other plans
        Object.keys(couponStates).forEach(planId => {
          if (planId !== plan.planId) {
            updateCouponState(planId, {
              appliedCoupon: null,
              couponCode: "",
              couponError: null
            })
          }
        })

        updateCouponState(plan.planId, {
          appliedCoupon: data.data,
          couponError: null,
          isValidatingCoupon: false
        })
      } else {
        updateCouponState(plan.planId, {
          appliedCoupon: null,
          couponError: data.error || "Invalid coupon code",
          isValidatingCoupon: false
        })
      }
    } catch (error: any) {
      let errorMessage = "Failed to validate coupon. Please try again."

      // Handle different types of errors
      if (error.response) {
        // Server responded with error status
        const status = error.response.status
        const data = error.response.data

        switch (status) {
          case 400:
            errorMessage = data?.error || "Invalid coupon code"
            break
          case 404:
            errorMessage = "Coupon not found"
            break
          case 401:
            errorMessage = "Please log in to use coupons"
            break
          case 500:
            errorMessage = "Server error. Please try again later"
            break
          default:
            errorMessage = data?.error || "Failed to validate coupon"
        }
      } else if (error.request) {
        // Network error
        errorMessage = "Network error. Please check your connection and try again"
      } else {
        // Other error
        errorMessage = error.message || "An unexpected error occurred"
      }

      updateCouponState(plan.planId, {
        appliedCoupon: null,
        couponError: errorMessage,
        isValidatingCoupon: false
      })
    }
  }

  // Remove applied coupon
  const removeCoupon = (planId: string) => {
    updateCouponState(planId, {
      appliedCoupon: null,
      couponCode: "",
      couponError: null
    })
  }

  // State for forms
  const [supportTicket, setSupportTicket] = useState<SupportTicketFormData>({
    subject: "",
    priority: "medium",
    description: "",
    category: "billing"
  })


  const [availablePlans, setAvailablePlans] = useState<any[]>([])
  const [plansLoading, setPlansLoading] = useState(false)
  const [plansError, setPlansError] = useState<string | null>(null)
  const [razorpayKeyId, setRazorpayKeyId] = useState<string | null>(null)
  const [hasYearlyPlans, setHasYearlyPlans] = useState(false)

  // Version counter — increments on every fetchAvailablePlans call so stale responses are discarded
  const plansFetchVersionRef = useRef(0)

  // Invoice state
  const [invoices, setInvoices] = useState<any[]>([])
  const [invoicesLoading, setInvoicesLoading] = useState(false)
  const [invoicesError, setInvoicesError] = useState<string | null>(null)
  const [downloadingInvoiceId,  setDownloadingInvoiceId]  = useState<string | null>(null)
  const [downloadingRazorpayId, setDownloadingRazorpayId] = useState<string | null>(null)

  const handleRazorpayDownload = async (invoice: any) => {
    const paymentId = invoice.paymentId
    if (!paymentId) { toast.info("No Razorpay payment ID found"); return }
    setDownloadingRazorpayId(paymentId)
    try {
      const response = await fetch(`/api/billingInvoices/razorpay/${paymentId}/download`)
      const data = await response.json()
      if (!response.ok || !data.success) {
        throw new Error(data.error || `HTTP ${response.status}`)
      }
      // Open the original Razorpay-hosted invoice in a new tab
      window.open(data.url, '_blank', 'noopener,noreferrer')
      toast.success("Razorpay invoice opened")
    } catch (error: any) {
      console.error('Razorpay invoice error:', error)
      toast.error(error.message || "Failed to fetch Razorpay invoice")
    } finally {
      setDownloadingRazorpayId(null)
    }
  }

  const handleInvoiceDownload = async (invoice: any) => {
    setDownloadingInvoiceId(invoice.id)
    try {
      let downloadUrl: string
      let filename: string

      if (invoice.source === 'razorpay') {
        downloadUrl = `/api/billingInvoices/razorpay/${invoice.id}/download`
        filename = `razorpay-invoice-${invoice.id}.pdf`
      } else if (invoice.source === 'database' || invoice.id) {
        downloadUrl = `/api/billingInvoices/${invoice.id}/download`
        filename = `invoice-${invoice.number || invoice.id}.pdf`
      } else if (invoice.pdfUrl) {
        downloadUrl = invoice.pdfUrl
        filename = `invoice-${invoice.number || invoice.id}.pdf`
      } else {
        toast.info("Invoice download not available")
        return
      }

      const response = await fetch(downloadUrl, { headers: { Accept: 'application/pdf' } })
      if (!response.ok) {
        const err = await response.json().catch(() => ({ error: 'Unknown error' }))
        throw new Error(err.error || `HTTP ${response.status}`)
      }

      const contentType = response.headers.get('content-type') || ''
      if (!contentType.includes('application/pdf')) {
        const err = await response.json().catch(() => ({ error: 'Invalid response' }))
        throw new Error(err.error || 'Server did not return a PDF')
      }

      const blob = await response.blob()
      const url  = URL.createObjectURL(blob)
      const link = Object.assign(document.createElement('a'), { href: url, download: filename })
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
      toast.success("Invoice downloaded successfully")
    } catch (error: any) {
      console.error('Invoice download error:', error)
      toast.error(error.message || "Failed to download invoice")
    } finally {
      setDownloadingInvoiceId(null)
    }
  }


  // Fetch available plans for upgrades
  const fetchAvailablePlans = async () => {
    // Capture this call's version; any older in-flight call will see its version is stale and bail out
    const myVersion = ++plansFetchVersionRef.current

    try {
      setPlansLoading(true)
      setPlansError(null)

      // Build query parameters using user's phone number - same as pricing page
      let currencyParam = ''

      if (user?.phone) {
        currencyParam = `?phone=${encodeURIComponent(user.phone)}`
      } else if (user?.company?.phone) {
        currencyParam = `?phone=${encodeURIComponent(user.company.phone)}`
      } else {
        currencyParam = '?currency=USD'
      }

      const response = await api.get(`/api/plans${currencyParam}&billingCycle=${billingCycle}`)
      const data = response.data

      // A newer fetch was started while this one was in-flight — discard stale result
      if (myVersion !== plansFetchVersionRef.current) return

      if (data.success && data.plans) {
        setAvailablePlans(data.plans)
        const yearlyAvailable = data.hasYearlyPlans || false
        setHasYearlyPlans(yearlyAvailable)
        if (!yearlyAvailable && billingCycle === 'yearly') {
          setBillingCycle('monthly')
        }
      } else {
        throw new Error(data.error || 'Failed to fetch plans')
      }
    } catch (error) {
      if (myVersion !== plansFetchVersionRef.current) return
      console.error('Failed to fetch available plans:', error)
      setPlansError(error instanceof Error ? error.message : 'Failed to fetch plans')
    } finally {
      if (myVersion === plansFetchVersionRef.current) {
        setPlansLoading(false)
      }
    }
  }

  // Fetch invoices from API
  const fetchInvoices = async () => {
    try {
      setInvoicesLoading(true)
      setInvoicesError(null)

      const response = await api.get('/api/billingInvoices')
      const data = response.data

      if (data.success && data.invoices) {
        setInvoices(data.invoices)
      } else {
        throw new Error(data.error || 'Failed to fetch invoices')
      }
    } catch (error) {
      console.error('Failed to fetch invoices:', error)
      setInvoicesError(error instanceof Error ? error.message : 'Failed to fetch invoices')
      // Error toast is handled by axios interceptor
    } finally {
      setInvoicesLoading(false)
    }
  }

  // Refresh invoices using POST method
  const refreshInvoices = async () => {
    try {
      setInvoicesLoading(true)
      setInvoicesError(null)

      const response = await api.post('/api/billingInvoices', { action: 'refresh' })
      const data = response.data

      if (data.success && data.invoices) {
        setInvoices(data.invoices)
        toast.success("Invoices refreshed successfully")
      } else {
        throw new Error(data.error || 'Failed to refresh invoices')
      }
    } catch (error) {
      console.error('Failed to refresh invoices:', error)
      setInvoicesError(error instanceof Error ? error.message : 'Failed to refresh invoices')
      // Error toast is handled by axios interceptor
    } finally {
      setInvoicesLoading(false)
    }
  }

  useEffect(() => {
    if (user && billingCycle) {
      fetchInvoices()
    }
  }, [user, billingCycle])

  // Fetch data on component mount
  useEffect(() => {
    if (user) {
      const fetchData = async () => {
        try {
          setIsLoading(true)
          // Fetch available plans for upgrades
          await fetchAvailablePlans()
          // Fetch invoices
          // Fetch Razorpay config
          await fetchRazorpayConfig()
        } catch (error) {
          console.error("Failed to fetch billing data:", error)
          toast.error("Failed to fetch billing data. Using mock data.")
        } finally {
          setIsLoading(false)
        }
      }
      fetchData()
    }
  }, [user, billingCycle]) // Refetch when user data or billing cycle changes

  // Do NOT use a useEffect to reset billingCycle based on hasYearlyPlans here.
  // hasYearlyPlans starts as false and is only populated after fetchAvailablePlans completes,
  // causing a race: the sync effect sets billingCycle='yearly', then this effect immediately
  // resets it back to 'monthly' because hasYearlyPlans is still false.
  // Instead, the reset is handled inside fetchAvailablePlans after the fetch resolves.




  // Fetch Razorpay configuration
  const fetchRazorpayConfig = async () => {
    try {
      setIsRazorpayConfigLoading(true)
      const response = await api.get('/api/config/razorpay')
      const data = response.data

      if (data.success) {
        setRazorpayKeyId(data.data.keyId)
      } else {
        console.error('Failed to fetch Razorpay config:', data.error)
      }
    } catch (error) {
      console.error('Error fetching Razorpay config:', error)
    } finally {
      setIsRazorpayConfigLoading(false)
    }
  }

  // Normalizes billing cycle strings from DB/API to consistent capitalized form
  const normalizeCycle = (s: string): 'Yearly' | 'Monthly' => {
    const l = (s || '').toLowerCase()
    return (l === 'yearly' || l === 'annual') ? 'Yearly' : 'Monthly'
  }

  // Helper function to check if plan change is a downgrade (plan tier or billing cycle)
  // This is used for restriction logic - Monthly → Yearly is NOT a downgrade even if plan tier is lower
  const isDowngrade = (currentPlanName: string, newPlanName: string, currentBillingCycle: string, newBillingCycle: string): boolean => {
    const planHierarchy: Record<string, number> = {
      "Starter": 1, "Free": 1, "Basic": 1, "Professional": 2, "Enterprise": 3
    }

    const currentLevel = planHierarchy[currentPlanName] || 0
    const newLevel = planHierarchy[newPlanName] || 0
    const isPlanTierDowngrade = newLevel < currentLevel

    const billingCycleHierarchy: Record<string, number> = { "Monthly": 1, "Yearly": 2 }
    const currentCycleLevel = billingCycleHierarchy[normalizeCycle(currentBillingCycle)]
    const newCycleLevel = billingCycleHierarchy[normalizeCycle(newBillingCycle)]
    const isBillingCycleDowngrade = newCycleLevel < currentCycleLevel
    const isBillingCycleUpgrade = newCycleLevel > currentCycleLevel

    // Monthly → Yearly: never restrict even if plan tier is lower
    if (isBillingCycleUpgrade) return false

    // Yearly → Monthly: restrict unless plan tier upgrades
    if (isBillingCycleDowngrade) return isPlanTierDowngrade || (currentLevel === newLevel)

    // Same billing cycle: restrict only on plan tier downgrade
    return isPlanTierDowngrade
  }

  // Helper function to determine if plan change is upgrade or downgrade for button text
  const getPlanChangeType = (currentPlanName: string, newPlanName: string, currentBillingCycle: string, newBillingCycle: string): 'upgrade' | 'downgrade' | 'same' => {
    const planHierarchy: Record<string, number> = {
      "Starter": 1, "Free": 1, "Basic": 1, "Professional": 2, "Enterprise": 3
    }

    const currentLevel = planHierarchy[currentPlanName] || 0
    const newLevel = planHierarchy[newPlanName] || 0
    const planTierChange = newLevel - currentLevel

    const billingCycleHierarchy: Record<string, number> = { "Monthly": 1, "Yearly": 2 }
    const currentCycleLevel = billingCycleHierarchy[normalizeCycle(currentBillingCycle)]
    const newCycleLevel = billingCycleHierarchy[normalizeCycle(newBillingCycle)]
    const billingCycleChange = newCycleLevel - currentCycleLevel

    // Monthly → Yearly: always upgrade regardless of plan tier
    if (billingCycleChange > 0) return 'upgrade'

    // Yearly → Monthly: upgrade only if plan tier also upgrades
    if (billingCycleChange < 0) return planTierChange > 0 ? 'upgrade' : 'downgrade'

    // Same billing cycle: use plan tier
    if (planTierChange > 0) return 'upgrade'
    if (planTierChange < 0) return 'downgrade'
    return 'same'
  }

  // Shared post-payment activation logic.
  // verify-payment / verify-subscription already updated company (planId, subscriptionPlan,
  // billingCycle, status=Active) and the SubscriptionPayment record, so we only need to
  // mark the user active and refresh the session here.
  const activateSubscription = async (_plan: any, successMessage: string) => {
    const activationResponse = await api.post('/api/user/update-status', { isActive: true })
    if (activationResponse.status !== 200) throw new Error('Failed to activate user')

    setLoadingPlanId(null)
    await refreshUser()
    toast.success(successMessage)
    window.location.reload()
    return true
  }

  // Maps Razorpay payment.failed error to a user-readable message
  const getRazorpayFailureMessage = (response: any): string => {
    const err = response?.error || {}
    const reason: string = (err.reason || "").toLowerCase()
    const source: string = (err.source || "").toLowerCase()
    const description: string = err.description || ""

    if (reason.includes("mandate") || reason.includes("recurring") || reason === "payment_mandate_declined") {
      return "Your card does not support recurring/auto-debit payments. Please try a different debit card or contact your bank to enable auto-debit."
    }
    if (reason === "authentication_failed") {
      return "Payment authentication failed (OTP / 3D Secure). Please try again."
    }
    if (reason === "insufficient_funds" || reason === "low_balance") {
      return "Insufficient balance. Please try a different card."
    }
    if (reason === "payment_cancelled") {
      return "Payment was cancelled."
    }
    if (reason === "card_stolen" || reason === "card_blocked" || reason === "card_not_active") {
      return "Your card is blocked or inactive. Please use a different card."
    }
    if (source === "bank" || source === "issuer") {
      return description
        ? `Payment declined by your bank: ${description}. Please try a different card.`
        : "Payment declined by your bank. Please try a different card or contact your bank."
    }
    if (description) return `Payment failed: ${description}`
    return "Payment failed. Please try a different card or contact support."
  }

  // Handle successful Razorpay Subscription checkout (recurring)
  const handleSubscriptionSuccess = async (response: any, plan: any) => {
    try {
      const verifyResponse = await api.post("/api/payment/verify-subscription", {
        razorpay_payment_id: response.razorpay_payment_id,
        razorpay_subscription_id: response.razorpay_subscription_id,
        razorpay_signature: response.razorpay_signature,
      })

      if (!verifyResponse.data.success) {
        throw new Error(verifyResponse.data.error || "Subscription verification failed")
      }

      await activateSubscription(plan, "Recurring subscription activated successfully!")
    } catch (error: any) {
      console.error("Subscription verification error:", error)
      if (error.response?.status === 409) {
        const d = error.response.data
        toast.error(d.periodEnd
          ? `Plan switches are only available at the end of your current billing period on ${d.periodEnd}.`
          : d.error || "Plan switch not allowed before period end")
      } else {
        toast.error(error.response?.data?.error || "Subscription verification failed. Please contact support.")
      }
      setLoadingPlanId(null)
    }
  }

  // Handle successful Razorpay Order checkout (one-time / coupon)
  const handlePaymentSuccess = async (paymentResponse: any, plan: any) => {
    try {
      const baseAmount = (hasYearlyPlans && billingCycle === 'yearly')
        ? (plan.yearlyPrice || plan.monthlyPrice || 0)
        : (plan.monthlyPrice || 0)

      await api.post("/api/payment/track", {
        planId: plan.planId,
        amount: baseAmount,
        currency: plan.currency || "INR",
        status: "completed",
      })

      const verifyResponse = await api.post("/api/payment/verify-payment", {
        razorpay_payment_id: paymentResponse.razorpay_payment_id,
        razorpay_order_id: paymentResponse.razorpay_order_id,
        razorpay_signature: paymentResponse.razorpay_signature,
      })

      if (!verifyResponse.data.success) {
        throw new Error(verifyResponse.data.error || "Payment verification failed")
      }

      await activateSubscription(plan, "Subscription activated successfully!")
    } catch (error: any) {
      console.error("Payment verification error:", error)
      if (error.response?.status === 409) {
        const d = error.response.data
        toast.error(d.periodEnd
          ? `Plan switches are only available at the end of your current billing period on ${d.periodEnd}.`
          : d.error || "Plan switch not allowed before period end")
      } else {
        toast.error(error.response?.data?.error || "Payment verification failed. Please contact support.")
      }
      setLoadingPlanId(null)
    }
  }

  // Razorpay only accepts Indian mobile numbers (+91XXXXXXXXXX or 10-digit).
  // Passing a non-Indian number causes BAD_REQUEST_ERROR: invalid_contact_number.
  const sanitizeRazorpayPhone = (phone: string | undefined): string | undefined => {
    if (!phone) return undefined
    const clean = phone.replace(/\s+/g, '')
    if (/^\+91\d{10}$/.test(clean) || /^\d{10}$/.test(clean)) return clean
    return undefined
  }

  // Show GST breakdown dialog before opening Razorpay
  const handlePlanClick = (plan: any) => {
    const isInr = (plan.currency || 'INR').toUpperCase() === 'INR'
    const selectedCycle = (hasYearlyPlans && billingCycle === 'yearly') ? "Yearly" : "Monthly"
    const base = (hasYearlyPlans && billingCycle === 'yearly')
      ? (plan.yearlyPrice || plan.monthlyPrice || 0)
      : (plan.monthlyPrice || 0)
    const couponState = getCouponState(plan.planId)
    const afterCoupon = couponState.appliedCoupon ? couponState.appliedCoupon.finalAmount : base
    const gst = isInr ? Math.round(afterCoupon * 0.18 * 100) / 100 : 0
    const total = Math.round((afterCoupon + gst) * 100) / 100

    if (isInr && gst > 0) {
      setCheckoutSummary({ plan, basePrice: afterCoupon, gst, total, currency: plan.currency || 'INR', cycle: selectedCycle })
    } else {
      handleUpgradePlan(plan)
    }
  }

  // Upgrade plan - uses recurring subscription checkout when no coupon, order otherwise
  const handleUpgradePlan = async (plan: any) => {
    const newBillingCycle = (hasYearlyPlans && billingCycle === 'yearly') ? "Yearly" : "Monthly"
    const activeCycle = normalizeCycle(subscriptionStatus?.latestPayment?.billingCycle || currentSubscription?.billingCycle || currentBillingCycle || "Monthly")

    // Only early-exit if BOTH plan and billing cycle match — same plan on a different cycle is a downgrade, not "current plan"
    if (plan.planId === currentPlan?.id && !isPlanExpired && activeCycle === newBillingCycle) {
      toast.info("This is your current plan")
      return
    }

    const currentPlanName = currentPlan?.displayName || currentSubscription?.planName || user?.company?.subscriptionPlan || ""
    const currentBillingCycleValue = currentSubscription?.billingCycle || user?.company?.billingCycle || "Monthly"

    const isDowngradeAttempt = isDowngrade(currentPlanName, plan.name || plan.displayName, currentBillingCycleValue, newBillingCycle)

    if (isDowngradeAttempt && currentSubscription?.nextBilling) {
      const periodEnd = new Date(currentSubscription.nextBilling)
      if (new Date() < periodEnd) {
        toast.error(`Plan switches are only available at the end of your current billing period on ${formatDate(periodEnd)}.`)
        return
      }
    }

    try {
      setLoadingPlanId(plan.planId)

      if (!razorpayKeyId) throw new Error("Razorpay configuration not loaded. Please try again.")

      const baseAmount = (hasYearlyPlans && billingCycle === 'yearly')
        ? (plan.yearlyPrice || plan.monthlyPrice || 0)
        : (plan.monthlyPrice || 0)

      await api.post("/api/payment/track", {
        planId: plan.planId,
        amount: baseAmount,
        currency: plan.currency || "INR",
        status: "pending",
      })

      const razorpayLoaded = await loadRazorpayScript()
      if (!razorpayLoaded) throw new Error("Failed to load Razorpay script")

      const couponState = getCouponState(plan.planId)
      const finalAmount = couponState.appliedCoupon ? couponState.appliedCoupon.finalAmount : baseAmount
      const selectedBillingCycle = (hasYearlyPlans && billingCycle === 'yearly') ? "Yearly" : "Monthly"
      const currency = plan.currency || "INR"

      const RazorpayConstructor = getRazorpay()
      if (!RazorpayConstructor) throw new Error("Razorpay not available")

      // Zero-amount path: 100% coupon discount — skip gateway entirely
      if (finalAmount === 0) {
        const orderResponse = await api.post("/api/payment/create-order", {
          plan: plan.planId,
          billingCycle: selectedBillingCycle,
          amount: 0,
          currency,
          couponId: couponState.appliedCoupon?.coupon?.id,
        })

        if (!orderResponse.data.success) throw new Error(orderResponse.data.error || "Failed to create order")

        const updateResponse = await api.post("/api/subscription/update", {
          planId: plan.planId,
          billingCycle: selectedBillingCycle,
          amount: 0,
          currency,
          couponId: couponState.appliedCoupon?.coupon?.id,
          paymentDetails: {
            orderId: orderResponse.data.orderId,
            paymentId: orderResponse.data.paymentId,
            status: "completed",
            method: "coupon_discount",
            invoiceId: orderResponse.data.invoiceId,
          },
        })

        if (updateResponse.status === 409) {
          const d = updateResponse.data
          toast.error(d.periodEnd
            ? `Plan switches are only available at the end of your current billing period on ${d.periodEnd}.`
            : d.error || "Plan switch not allowed before period end")
          setLoadingPlanId(null)
          return
        }

        if (!updateResponse.data.success) throw new Error(updateResponse.data.error || "Failed to update subscription")

        const activationResponse = await api.post('/api/user/update-status', { isActive: true })
        if (activationResponse.status !== 200) throw new Error('Failed to activate user')

        setLoadingPlanId(null)
        await refreshUser()
        toast.success("Subscription activated successfully with your coupon!")
        window.location.reload()
        return
      }

      // Coupon with partial discount: use one-time order (Razorpay subscriptions don't support mid-cycle discounts)
      if (couponState.appliedCoupon) {
        const orderResponse = await api.post("/api/payment/create-order", {
          plan: plan.planId,
          billingCycle: selectedBillingCycle,
          amount: finalAmount,
          currency,
          couponId: couponState.appliedCoupon?.coupon?.id,
        })

        if (!orderResponse.data.success) throw new Error(orderResponse.data.error || "Failed to create payment order")

        const chargeAmount = orderResponse.data.totalAmount || finalAmount
        const isInrOrder = currency.toUpperCase() === 'INR'
        const gstAmtOrder = orderResponse.data.gstAmount || 0
        const rzp = new RazorpayConstructor({
          key: razorpayKeyId,
          amount: Math.round(chargeAmount * 100),
          currency,
          name: "Duct Architect",
          description: isInrOrder && gstAmtOrder > 0
            ? `${plan.name} Plan - ${selectedBillingCycle} (Coupon Applied) | Incl. GST: Rs.${gstAmtOrder.toFixed(2)}`
            : `${plan.name} Plan - ${selectedBillingCycle} (Coupon Applied)`,
          order_id: orderResponse.data.orderId,
          prefill: { name: `${user?.firstName} ${user?.lastName}`, email: user?.email, contact: sanitizeRazorpayPhone(user?.phone) },
          retry: { enabled: false },
          handler: (response: any) => handlePaymentSuccess(response, plan),
          modal: {
            ondismiss: () => {
              setLoadingPlanId(null)
              api.post("/api/payment/track", { planId: plan.planId, amount: finalAmount, currency, status: "cancelled" }).catch(() => {})
              toast.error("Payment was cancelled. No charges have been made.")
            },
          },
          notes: { plan: plan.planId, billingCycle: selectedBillingCycle, companyId: user?.company?.id || "", userId: user?.id || "" },
          theme: { color: "#2563EB" },
        })
        rzp.on("payment.failed", (response: any) => {
          setLoadingPlanId(null)
          toast.error(getRazorpayFailureMessage(response), { duration: 6000 })
        })
        rzp.open()
        return
      }

      // Full-price path: create recurring subscription.
      // Use upgrade-subscription when user already has an active plan (cancels old Razorpay sub first).
      const isActiveSubscriber = !isPlanExpired && !!currentPlan && planStatus === "Active"
      const subEndpoint = isActiveSubscriber
        ? "/api/payment/upgrade-subscription"
        : "/api/payment/create-subscription"

      const subResponse = await api.post(subEndpoint, {
        planId: plan.planId,
        billingCycle: selectedBillingCycle,
        amount: finalAmount,
        currency,
      })

      if (!subResponse.data.success) throw new Error(subResponse.data.error || "Failed to create subscription")

      const isInrSub = currency.toUpperCase() === 'INR'
      const gstAmtSub = subResponse.data.gstAmount || 0
      const rzp = new RazorpayConstructor({
        key: razorpayKeyId,
        subscription_id: subResponse.data.subscriptionId,
        name: "Duct Architect",
        description: isInrSub && gstAmtSub > 0
          ? `${plan.name} Plan - ${selectedBillingCycle} Recurring | Incl. GST: Rs.${gstAmtSub.toFixed(2)}`
          : `${plan.name} Plan - ${selectedBillingCycle} Recurring Subscription`,
        prefill: { name: `${user?.firstName} ${user?.lastName}`, email: user?.email, contact: sanitizeRazorpayPhone(user?.phone) },
        handler: (response: any) => handleSubscriptionSuccess(response, plan),
        modal: {
          ondismiss: () => {
            setLoadingPlanId(null)
            api.post("/api/payment/track", { planId: plan.planId, amount: finalAmount, currency, status: "cancelled" }).catch(() => {})
            toast.error("Payment was cancelled. No charges have been made.")
          },
        },
        notes: { plan: plan.planId, billingCycle: selectedBillingCycle, companyId: user?.company?.id || "", userId: user?.id || "" },
        theme: { color: "#2563EB" },
      })
      rzp.on("payment.failed", (response: any) => {
        setLoadingPlanId(null)
        toast.error(getRazorpayFailureMessage(response), { duration: 6000 })
      })
      rzp.open()

    } catch (error: any) {
      console.error('Upgrade error:', error)
      if (error.response?.status === 409) {
        const d = error.response.data
        toast.error(d.periodEnd
          ? `Plan switches are only available at the end of your current billing period on ${d.periodEnd}.`
          : d.error || "Plan switch not allowed before period end")
      } else {
        toast.error(error.response?.data?.error || "Failed to upgrade plan. Please try again.")
      }
      setLoadingPlanId(null)
    }
  }


  // Contact support
  const handleContactSupport = async () => {
    // Validate form data
    if (!supportValidation.validate(supportTicket, supportTicketSchema)) {
      toast.error("Please fix the form errors before submitting.")
      return
    }

    try {
      setIsLoading(true)
      const result = await billingService.createSupportTicket(supportTicket)

      setShowSupportDialog(false)
      setSupportTicket({ subject: "", priority: "medium", description: "", category: "billing" })
      supportValidation.clearErrors()

      toast.success("Your support ticket has been submitted successfully")
    } catch (error) {
      toast.error("Failed to create support ticket. Please try again.")
    } finally {
      setIsLoading(false)
    }
  }


  const getStatusIcon = (status: string) => {
    switch (status) {
      case "paid":
        return <CheckCircle className="h-4 w-4" />
      case "pending":
        return <Clock className="h-4 w-4" />
      case "overdue":
        return <AlertCircle className="h-4 w-4" />
      default:
        return <Clock className="h-4 w-4" />
    }
  }

  // Use the proper currency formatting from useFormatting hook
  const { formatCurrency: formatCurrencyFromPreferences, formatDate } = useFormatting()

  // Custom currency formatting for invoices that may have different currencies
  const formatCurrencyWithCode = (amount: number, currency?: string) => {
    if (!currency) return formatCurrencyFromPreferences(amount)

    // Use Indian number formatting for INR, otherwise use standard formatting
    if (currency === 'INR') {
      return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      }).format(amount)
    }

    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency,
    }).format(amount)
  }



  return (
    <div className="">





      {/* Support Dialog */}
      <Dialog open={showSupportDialog} onOpenChange={setShowSupportDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Contact Support</DialogTitle>
            <DialogDescription>
              Submit a support ticket for billing-related issues
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="supportSubject">Subject</Label>
              <Input
                id="supportSubject"
                placeholder="Brief description of the issue"
                value={supportTicket.subject}
                onChange={(e) => {
                  setSupportTicket(prev => ({ ...prev, subject: e.target.value }))
                  supportValidation.setFieldError("subject", "")
                }}
                className={supportValidation.hasError("subject") ? "border-red-500" : ""}
              />
              {supportValidation.hasError("subject") && (
                <p className="text-sm text-red-500">{supportValidation.getFieldError("subject")}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="supportPriority">Priority</Label>
              <select
                value={supportTicket.priority}
                onChange={(e) => setSupportTicket(prev => ({ ...prev, priority: e.target.value as "low" | "medium" | "high" | "critical" }))}
                className="flex h-10 w-full rounded-md border border-gray-300 dark:border-border bg-white dark:bg-background px-3 py-2 text-sm text-gray-700 dark:text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-primary disabled:cursor-not-allowed disabled:opacity-50"
              >
                <option value="" disabled>Select priority</option>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="supportDescription">Description</Label>
              <Textarea
                id="supportDescription"
                placeholder="Detailed description of the issue..."
                value={supportTicket.description}
                onChange={(e) => {
                  setSupportTicket(prev => ({ ...prev, description: e.target.value }))
                  supportValidation.setFieldError("description", "")
                }}
                className={supportValidation.hasError("description") ? "border-red-500" : ""}
                rows={4}
              />
              {supportValidation.hasError("description") && (
                <p className="text-sm text-red-500">{supportValidation.getFieldError("description")}</p>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => {
              setShowSupportDialog(false)
              supportValidation.clearErrors()
              setSupportTicket({ subject: "", priority: "medium", description: "", category: "billing" })
            }}>
              Cancel
            </Button>
            <Button onClick={handleContactSupport} disabled={isLoading}>
              {isLoading ? (
                <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <User className="h-4 w-4 mr-2" />
              )}
              Submit Ticket
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* GST Checkout Summary Dialog */}
      {checkoutSummary && (
        <Dialog open onOpenChange={() => setCheckoutSummary(null)}>
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle className="text-lg font-bold">Order Summary</DialogTitle>
              <DialogDescription>
                Review your charges before proceeding to payment.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3 py-2">
              <div className="text-sm font-medium text-gray-700 dark:text-foreground">
                {checkoutSummary.plan.name} Plan — {checkoutSummary.cycle}
              </div>
              <div className="rounded-lg border border-gray-200 dark:border-border bg-gray-50 dark:bg-muted p-4 space-y-2 text-sm">
                <div className="flex justify-between text-gray-600 dark:text-muted-foreground">
                  <span>Base price</span>
                  <span>₹{checkoutSummary.basePrice.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                </div>
                <div className="flex justify-between text-gray-500 dark:text-muted-foreground">
                  <span>GST (18%)</span>
                  <span>+ ₹{checkoutSummary.gst.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                </div>
                <div className="flex justify-between font-bold text-gray-900 dark:text-foreground border-t border-gray-200 dark:border-border pt-2 mt-1 text-base">
                  <span>Total payable</span>
                  <span>₹{checkoutSummary.total.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                </div>
              </div>
              <p className="text-xs text-gray-400 dark:text-muted-foreground">GST at 18% is applicable for Indian users as per government regulations. A GST invoice will be provided after payment.</p>
            </div>
            <DialogFooter className="gap-2">
              <Button variant="outline" onClick={() => setCheckoutSummary(null)}>Cancel</Button>
              <Button
                disabled={loadingPlanId !== null}
                onClick={() => {
                  const plan = checkoutSummary.plan
                  setCheckoutSummary(null)
                  handleUpgradePlan(plan)
                }}
              >
                {loadingPlanId !== null ? <RefreshCw className="h-4 w-4 mr-2 animate-spin" /> : null}
                Confirm & Pay ₹{checkoutSummary.total.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Header */}
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-3xl font-bold">Billing & Subscription</h1>
          <p className="text-muted-foreground">Manage your subscription, view invoices, and update payment methods</p>
        </div>
      </div>

      {/* Tabs */}


      {/* <div className="mb-8 border-b-2 border-gray-200">
          <nav className="-mb-0.5 flex space-x-8">
            <button
              onClick={() => setActiveTab("overview")}
              className={`flex items-center gap-2 whitespace-nowrap border-b-2 px-1 py-4 text-sm font-semibold transition-colors ${
                activeTab === "overview"
                  ? "border-gray-900 text-gray-900"
                  : "border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700"
              }`}
            >
              <Package className="h-4 w-4" />
              Overview
            </button>
            <button
              onClick={() => setActiveTab("invoices")}
              className={`flex items-center gap-2 whitespace-nowrap border-b-2 px-1 py-4 text-sm font-semibold transition-colors ${
                activeTab === "invoices"
                  ? "border-gray-900 text-gray-900"
                  : "border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700"
              }`}
            >
              <CreditCard className="h-4 w-4" />
              Invoices
            </button>
          </nav>
        </div> */}

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="inline-flex w-auto">
          <TabsTrigger value="overview" className="flex items-center gap-2" onClick={() => setActiveTab("overview")}>
            <Building2 className="h-4 w-4" />
            Overview
          </TabsTrigger>
          <TabsTrigger value="invoices" className="flex items-center gap-2" onClick={() => setActiveTab("invoices")}>
            <Receipt className="h-4 w-4" />
            Invoices
          </TabsTrigger>

        </TabsList>

        {activeTab === "overview" ? (
          <div className="space-y-10">
            {/* Current Plan Highlight */}
            {planLoading ? (
              <div className="rounded-2xl bg-gradient-to-br from-blue-600 to-blue-800 dark:from-slate-800 dark:to-slate-900 dark:border dark:border-border p-8 text-white shadow-xl">
                <div className="animate-pulse">
                  <div className="h-6 bg-white/20 rounded w-32 mb-4"></div>
                  <div className="h-12 bg-white/20 rounded w-48 mb-2"></div>
                  <div className="h-8 bg-white/20 rounded w-32 mb-4"></div>
                  <div className="h-4 bg-white/20 rounded w-48"></div>
                </div>
              </div>
            ) : planError ? (
              <div className="rounded-2xl bg-gradient-to-br from-red-600 to-red-800 p-8 text-white shadow-xl">
                <div className="text-center">
                  <AlertCircle className="h-12 w-12 mx-auto mb-4" />
                  <h2 className="text-2xl font-bold mb-2">Failed to load plan</h2>
                  <p className="text-red-200 mb-4">{planError}</p>
                  <Button
                    variant="outline"
                    className="bg-white text-red-600 hover:bg-red-50"
                    onClick={() => window.location.reload()}
                  >
                    <RefreshCw className="h-4 w-4 mr-2" />
                    Retry
                  </Button>
                </div>
              </div>
            ) : currentPlan ? (
              <div className="rounded-2xl bg-gradient-to-br from-blue-600 to-blue-800 dark:from-slate-800 dark:to-slate-900 dark:border dark:border-border p-8 text-white dark:text-foreground shadow-xl">
                <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
                  <div className="flex-1">
                    <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-white/20 px-3 py-1 text-xs font-semibold backdrop-blur-sm">
                      {isPlanExpired ? (
                        <>
                          <AlertTriangle className="h-3 w-3 text-red-400" />
                          <span className="text-red-400">Expired</span>
                        </>
                      ) : (
                        <>
                          <Check className="h-3 w-3" />
                          Active Subscription
                        </>
                      )}
                    </div>
                    <h2 className="mt-3 text-3xl font-bold">{currentPlan.displayName || currentPlan?.planName || ""}</h2>
                    <p className="mt-2 text-5xl font-bold">
                      {(() => {
                        const lp = subscriptionStatus?.latestPayment
                        const userCurrency = (currentSubscription?.currency || 'INR').toUpperCase()
                        const lpCurrency = (lp?.currency || '').toUpperCase()
                        // Use actual paid amount when currency matches — avoids showing wrong USD amount for old records
                        const amount = (lp?.amount && lpCurrency === userCurrency)
                          ? Number(lp.amount)
                          : normalizeCycle(lp?.billingCycle || currentBillingCycle) === 'Monthly'
                            ? currentPlan.monthlyPrice
                            : currentPlan.yearlyPrice
                        return formatCurrencyWithCode(amount, currentSubscription?.currency)
                      })()}
                      <span className="text-xl font-normal text-gray-300">
                        /{normalizeCycle(subscriptionStatus?.latestPayment?.billingCycle || currentBillingCycle) === 'Monthly' ? 'month' : 'year'}
                      </span>
                    </p>

                    {/* Expired Plan Message */}
                    {isPlanExpired && (
                      <div className="mt-4 rounded-lg bg-white/10 p-3 border border-white/20">
                        <p className="text-sm text-white">
                          <AlertTriangle className="inline h-4 w-4 mr-1 text-red-400" />
                          Your subscription <span className="text-red-400 font-semibold">expired</span> on {formatDate(subscriptionStatus?.latestPayment?.endDate || currentSubscription?.nextBilling)}.
                          Renew now to continue using premium features.
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="grid w-full gap-6 lg:w-auto lg:grid-cols-2">
                    <div className="rounded-xl bg-white/10 p-5 backdrop-blur-sm">
                      <div className="flex items-center gap-2 text-sm font-medium text-gray-300 dark:text-muted-foreground">
                        <Calendar className="h-4 w-4" />
                        Billing Cycle
                      </div>
                      <div className="mt-2 space-y-2 text-sm">
                        <div className="flex justify-between gap-2">
                          <span className="">Cycle:</span>
                          <span className="font-semibold capitalize">
                            {normalizeCycle(subscriptionStatus?.latestPayment?.billingCycle || currentBillingCycle)}
                          </span>
                        </div>
                        {(subscriptionStatus?.latestPayment?.startDate || currentSubscription?.startDate) && (
                          <div className="flex justify-between gap-2">
                            <span className="">Started:</span>
                            <span className="font-semibold">
                              {formatDate(subscriptionStatus?.latestPayment?.startDate || currentSubscription?.startDate)}
                            </span>
                          </div>
                        )}
                        {(subscriptionStatus?.latestPayment?.endDate || currentSubscription?.nextBilling) && (
                          <div className="flex justify-between gap-2">
                            <span className="">
                              {isPlanExpired
                                ? <span className="text-red-400">Expired on:</span>
                                : normalizeCycle(subscriptionStatus?.latestPayment?.billingCycle || currentBillingCycle) === 'Yearly'
                                  ? 'Valid until:'
                                  : 'Renews on:'}
                            </span>
                            <span className="font-semibold">
                              {formatDate(subscriptionStatus?.latestPayment?.endDate || currentSubscription?.nextBilling)}
                            </span>
                          </div>
                        )}
                        {!isPlanExpired && normalizeCycle(subscriptionStatus?.latestPayment?.billingCycle || currentBillingCycle) === 'Yearly' && (subscriptionStatus?.latestPayment?.endDate || currentSubscription?.nextBilling) && (
                          <div className="text-xs text-green-300 mt-1">Includes Free {YEARLY_FREE_MONTHS} months free (Free {YEARLY_FREE_MONTHS})</div>
                        )}
                      </div>
                    </div>

                    <div className="rounded-xl bg-white/10 p-5 backdrop-blur-sm">
                      <div className="text-sm font-medium text-gray-300 dark:text-muted-foreground">Plan Features</div>
                      <div className="mt-2 space-y-2 text-sm">
                        <div className="flex justify-between gap-2">
                          <span className="">Storage:</span>
                          <span className="font-semibold">{currentPlan.storageLimit || 'Unlimited'}</span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="">Support:</span>
                          <span className="font-semibold capitalize">{currentPlan.supportLevel || 'Email'}</span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="">Payment:</span>
                          <span className="font-semibold">Razorpay</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Renew Button - Only show for expired plans */}
                {isPlanExpired && (
                  <div className="mt-6 pt-6 border-t border-white/20">
                    <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
                      <div className="text-sm text-white">
                        <Clock className="inline h-4 w-4 mr-1" />
                        Subscription access has been suspended. <span className="text-red-400 font-semibold">Renew</span> to restore full functionality.
                      </div>
                      <Button
                        className="bg-white text-blue-600 hover:bg-blue-50 font-semibold px-6 py-3 rounded-lg shadow-lg transition-all hover:scale-105"
                        onClick={() => {
                          // Find the current plan in available plans and trigger renewal
                          const renewalPlan = availablePlans.find(p =>
                            p.planId === currentPlan?.id ||
                            p.name === currentPlan?.displayName ||
                            p.name === currentPlan?.planName
                          )
                          if (renewalPlan) {
                            handleUpgradePlan(renewalPlan)
                          } else {
                            // If exact plan not found, find a similar plan or show error
                            const similarPlan = availablePlans.find(p =>
                              p.name?.toLowerCase().includes(currentPlan?.displayName?.toLowerCase() || '') ||
                              p.displayName?.toLowerCase().includes(currentPlan?.displayName?.toLowerCase() || '')
                            )
                            if (similarPlan) {
                              handleUpgradePlan(similarPlan)
                            } else {
                              toast.error("Unable to find renewal plan. Please contact support.")
                            }
                          }
                        }}
                        disabled={loadingPlanId !== null || isRazorpayConfigLoading || availablePlans.length === 0}
                      >
                        {loadingPlanId !== null ? (
                          <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                        ) : isRazorpayConfigLoading ? (
                          <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                        ) : (
                          <RefreshCw className="h-4 w-4 mr-2" />
                        )}
                        {isRazorpayConfigLoading ? "Loading..." : "Renew Subscription"}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-2xl bg-gradient-to-br from-gray-600 to-gray-800 p-8 text-white shadow-xl">
                <div className="text-center">
                  <Building2 className="h-12 w-12 mx-auto mb-4" />
                  <h2 className="text-2xl font-bold mb-2">No Active Plan</h2>
                  <p className="text-gray-200 mb-4">Choose a plan to get started</p>
                  <Button
                    className="bg-white text-gray-800 hover:bg-gray-100"
                    onClick={() => {
                      // Find the first available plan and upgrade directly
                      const firstPlan = availablePlans.find(p => p.id !== currentPlan?.id)
                      if (firstPlan) {
                        handleUpgradePlan(firstPlan)
                      } else {
                        toast.error("No plans available")
                      }
                    }}
                    disabled={loadingPlanId !== null || isRazorpayConfigLoading || availablePlans.length === 0}
                  >
                    {loadingPlanId !== null ? (
                      <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                    ) : isRazorpayConfigLoading ? (
                      <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <Plus className="h-4 w-4 mr-2" />
                    )}
                    {isRazorpayConfigLoading ? "Loading..." : "Choose a Plan"}
                  </Button>
                </div>
              </div>
            )}

            {/* Available Plans */}
            <div>
              <div className="mb-6 flex flex-col items-center justify-between gap-4 sm:flex-row sm:items-center">
                <h2 className="text-2xl font-bold text-gray-900 dark:text-foreground">Choose Your Plan</h2>

                {/* Billing Toggle - Only show if yearly plans are available */}
                {hasYearlyPlans && (
                  <div className="flex items-center justify-center">
                    <div className="bg-gray-100 dark:bg-muted p-1 rounded-lg">
                      <button
                        onClick={() => setBillingCycle('monthly')}
                        className={`px-6 py-2 rounded-md text-sm font-medium transition-all ${billingCycle === 'monthly'
                          ? 'bg-white dark:bg-card text-gray-900 dark:text-foreground shadow-sm'
                          : 'text-gray-600 dark:text-muted-foreground hover:text-gray-900 dark:hover:text-foreground'
                          }`}
                      >
                        Monthly
                      </button>
                      <button
                        onClick={() => setBillingCycle('yearly')}
                        className={`px-6 py-2 rounded-md text-sm font-medium transition-all relative ${billingCycle === 'yearly'
                          ? 'bg-white dark:bg-card text-gray-900 dark:text-foreground shadow-sm'
                          : 'text-gray-600 dark:text-muted-foreground hover:text-gray-900 dark:hover:text-foreground'
                          }`}
                      >
                        Yearly
                        <span className="absolute -top-2 -right-2 bg-green-500 text-white text-xs px-2 py-0.5 rounded-full">
                          Free {YEARLY_FREE_MONTHS} months
                        </span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
              {plansLoading ? (
                <div className="grid gap-6 lg:grid-cols-3">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="rounded-2xl border-2 border-gray-200 dark:border-border bg-white dark:bg-card p-8 shadow-lg animate-pulse">
                      <div className="h-6 bg-gray-200 dark:bg-muted rounded mb-2"></div>
                      <div className="h-4 bg-gray-200 dark:bg-muted rounded mb-4"></div>
                      <div className="h-12 bg-gray-200 dark:bg-muted rounded mb-6"></div>
                      <div className="space-y-3 mb-8">
                        <div className="h-4 bg-gray-200 dark:bg-muted rounded"></div>
                        <div className="h-4 bg-gray-200 dark:bg-muted rounded"></div>
                        <div className="h-4 bg-gray-200 dark:bg-muted rounded"></div>
                      </div>
                      <div className="h-12 bg-gray-200 dark:bg-muted rounded"></div>
                    </div>
                  ))}
                </div>
              ) : plansError ? (
                <div className="text-center py-8">
                  <AlertCircle className="h-12 w-12 mx-auto text-red-500 mb-4" />
                  <p className="text-red-600 mb-2">Failed to load plans</p>
                  <p className="text-sm text-muted-foreground mb-4">{plansError}</p>
                  <Button variant="outline" onClick={fetchAvailablePlans}>
                    <RefreshCw className="h-4 w-4 mr-2" />
                    Try Again
                  </Button>
                </div>
              ) : (
                <div className="grid gap-6 lg:grid-cols-3">
                  {availablePlans.map((plan) => {
                    const selectedCycleLabel = (hasYearlyPlans && billingCycle === 'yearly') ? "Yearly" : "Monthly"
                    const isCurrentPlan = (
                      currentPlan?.id === plan.planId ||
                      (!!currentPlan?.id && (currentPlan?.displayName || '').toLowerCase() === (plan.name || plan.displayName || '').toLowerCase())
                    ) && normalizeCycle(subscriptionStatus?.latestPayment?.billingCycle || currentBillingCycle) === selectedCycleLabel
                    const isPopular = plan.popular
                    const price = (hasYearlyPlans && billingCycle === 'yearly')
                      ? (plan.yearlyPrice || plan.monthlyPrice || 0)
                      : (plan.monthlyPrice || 0)

                    // Pre-compute for button text
                    const _curPlanName = currentPlan?.displayName || currentSubscription?.planName || user?.company?.subscriptionPlan || ""
                    const _curCycle = currentSubscription?.billingCycle || user?.company?.billingCycle || "Monthly"
                    const _newCycle = (hasYearlyPlans && billingCycle === 'yearly') ? "Yearly" : "Monthly"

                    return (
                      <div
                        key={plan.planId}
                        className={`relative flex flex-col justify-between rounded-2xl border-2 bg-white dark:bg-card p-8 shadow-lg transition-all hover:shadow-xl h-full ${isCurrentPlan
                          ? "border-blue-500 ring-4 ring-blue-500/10"
                          : isPopular
                            ? "border-gray-900 dark:border-border ring-4 ring-gray-900/10 dark:ring-border/20"
                            : "border-gray-200 dark:border-border hover:border-gray-300 dark:hover:border-border/60"
                          } ${isCurrentPlan && !isPlanExpired ? "opacity-75" : ""}`}
                      >
                        {isPopular && !isCurrentPlan && (
                          <div className="absolute -top-4 left-1/2 -translate-x-1/2 rounded-full bg-gray-900 px-4 py-1 text-xs font-bold text-white shadow-lg">
                            MOST POPULAR
                          </div>
                        )}
                        {isCurrentPlan && (
                          <div className="absolute -top-4 left-1/2 -translate-x-1/2 rounded-full bg-blue-500 px-4 py-1 text-xs font-bold text-white shadow-lg">
                            {isPlanExpired ? (
                              <>
                                CURRENT PLAN - <span className="text-red-200">EXPIRED</span>
                              </>
                            ) : (
                              "CURRENT PLAN"
                            )}
                          </div>
                        )}
                        <div>
                          <div className="mb-6">
                            <h3 className="text-2xl font-bold text-gray-900 dark:text-foreground">{plan.name}</h3>
                            <p className="mt-2 text-sm text-gray-600 dark:text-muted-foreground">{plan.description}</p>
                            {isCurrentPlan && isPlanExpired && (
                              <div className="mt-3 inline-flex items-center gap-1 rounded-full bg-red-100 px-3 py-1 text-xs font-medium text-red-800">
                                <AlertTriangle className="h-3 w-3" />
                                Subscription Expired
                              </div>
                            )}
                          </div>

                          <div className="mb-6">
                            {(() => {
                              // Check if marketing discount should be shown
                              const showDiscount = plan.showMarketingDiscount && plan.marketingDiscountPercent && plan.marketingDiscountPercent > 0

                              if (price === 0) {
                                return <span className="text-4xl font-bold text-gray-900 dark:text-foreground">Free</span>
                              }

                              const cycleLabel = billingCycle === 'monthly' ? 'month' : 'year'

                              if (showDiscount) {
                                const crossedOutPrice = price + (price * plan.marketingDiscountPercent / 100)
                                const isInrPlan = (plan.currency || 'INR').toUpperCase() === 'INR'
                                const fmtN = (n: number) => isInrPlan ? Math.round(n).toLocaleString('en-IN') : Math.round(n).toLocaleString('en-US')
                                return (
                                  <div className="flex items-baseline gap-1 flex-wrap">
                                    <span className="text-2xl text-red-400 line-through">
                                      {getCurrencySymbol(plan.currency || 'USD')} {fmtN(crossedOutPrice)}
                                    </span>
                                    <span className="text-4xl font-bold text-gray-900 dark:text-foreground">
                                      {getCurrencySymbol(plan.currency || 'USD')} {fmtN(price)}
                                    </span>
                                    <span className="text-lg text-gray-600 dark:text-muted-foreground">/{cycleLabel}</span>
                                  </div>
                                )
                              }

                              const isInrPlan = (plan.currency || 'INR').toUpperCase() === 'INR'
                              const fmtPrice = isInrPlan ? price.toLocaleString('en-IN') : price.toLocaleString('en-US')
                              return (
                                <div className="flex items-baseline gap-1">
                                  <span className="text-4xl font-bold text-gray-900 dark:text-foreground">
                                    {getCurrencySymbol(plan.currency || 'USD')} {fmtPrice}
                                  </span>
                                  <span className="text-lg text-gray-600 dark:text-muted-foreground">/{cycleLabel}</span>
                                </div>
                              )
                            })()}
                          </div>
                          {price > 0 && (plan.currency || 'INR').toUpperCase() === 'INR' && (
                            <div className="text-xs text-gray-400 dark:text-muted-foreground mt-1">+ 18% GST applicable at checkout</div>
                          )}

                          <ul className="mb-6 space-y-3">
                            {plan.features && plan.features.map((feature: any, index: number) => (
                              <li key={index} className="flex items-start gap-3 text-sm">
                                <Check className="mt-0.5 h-5 w-5 shrink-0 text-gray-900 dark:text-foreground" />
                                <span className="text-gray-700 dark:text-muted-foreground">
                                  {typeof feature === 'object' ? feature.name : feature}
                                </span>
                                {typeof feature === 'object' && feature.limit !== undefined && (
                                  <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 dark:bg-blue-500/15 text-blue-800 dark:text-blue-400 ml-2">
                                    {feature.limit === null || feature.limit === undefined ? 'Unlimited' : `Limit: ${feature.limit}`}
                                  </span>
                                )}
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div>

                          {/* Coupon Section */}
                          {price > 0 && (
                            <div className={`mb-6 ${isCurrentPlan && !isPlanExpired ? 'opacity-50 pointer-events-none' : ''}`}>
                              {(() => {
                                const couponState = getCouponState(plan.planId)
                                return (
                                  <div className="space-y-2">
                                    {!couponState.appliedCoupon ? (
                                      <div className="space-y-2">
                                        <div className="flex gap-2">
                                          <Input
                                            type="text"
                                            placeholder="Enter coupon code"
                                            value={couponState.couponCode}
                                            onChange={(e) => updateCouponState(plan.planId, { couponCode: e.target.value })}
                                            className="flex-1"
                                            disabled={(isCurrentPlan && !isPlanExpired) || couponState.isValidatingCoupon}
                                          />
                                          <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={() => validateCoupon(couponState.couponCode, plan)}
                                            disabled={(isCurrentPlan && !isPlanExpired) || couponState.isValidatingCoupon || !couponState.couponCode.trim()}
                                          >
                                            {couponState.isValidatingCoupon ? "..." : "Apply"}
                                          </Button>
                                        </div>
                                        {couponState.couponError && (
                                          <div className="mt-2 p-3 bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 rounded-md">
                                            <div className="flex items-start">

                                              <div>

                                                <p className="text-sm text-red-700 dark:text-red-400 mt-1">{couponState.couponError}</p>
                                              </div>
                                            </div>
                                          </div>
                                        )}
                                      </div>
                                    ) : (
                                      <div className="bg-green-50 dark:bg-green-500/10 border border-green-200 dark:border-green-500/30 rounded-lg p-3">
                                        <div className="flex items-center justify-between">
                                          <div className="flex items-center gap-2">
                                            <CheckCircle className="h-4 w-4 text-green-600 dark:text-green-400" />
                                            <div>
                                              <p className="text-sm font-medium text-green-800 dark:text-green-400">
                                                Coupon Applied: {couponState.appliedCoupon.coupon.code}
                                              </p>
                                              <p className="text-xs text-green-600 dark:text-green-400">
                                                {couponState.appliedCoupon.coupon.type === 'percentage'
                                                  ? `${couponState.appliedCoupon.coupon.value}% off`
                                                  : `${getCurrencySymbol(plan.currency || 'USD')} ${couponState.appliedCoupon.coupon.value} off`
                                                }
                                              </p>
                                            </div>
                                          </div>
                                          <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => removeCoupon(plan.planId)}
                                            className="text-green-600 dark:text-green-400 hover:text-green-800 dark:hover:text-green-300"
                                          >
                                            <X className="h-4 w-4" />
                                          </Button>
                                        </div>
                                        <p className="text-xs text-green-600 dark:text-green-400 mt-1">
                                          {couponState.appliedCoupon.coupon.type === 'percentage'
                                            ? `${couponState.appliedCoupon.coupon.value}% off`
                                            : `${getCurrencySymbol(plan.currency || 'USD')} ${couponState.appliedCoupon.coupon.value} off`
                                          }
                                        </p>
                                      </div>
                                    )}
                                  </div>
                                )
                              })()}
                            </div>
                          )}

                          {/* Price Summary - GST + coupon breakdown for paid plans */}
                          {/* {price > 0 && (() => {
                            const couponState = getCouponState(plan.planId)
                            const isInr = (plan.currency || 'INR').toUpperCase() === 'INR'
                            const afterCoupon = couponState.appliedCoupon ? couponState.appliedCoupon.finalAmount : price
                            const gst = isInr ? Math.round(afterCoupon * 0.18 * 100) / 100 : 0
                            const total = Math.round((afterCoupon + gst) * 100) / 100
                            const sym = getCurrencySymbol(plan.currency || 'INR')
                            const fmtAmt = (n: number) => isInr
                              ? n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                              : n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

                            return (
                              <div className="mb-4 p-3 bg-gray-50 rounded-lg text-sm space-y-1">
                                <div className="flex justify-between">
                                  <span className="text-gray-600">Base price:</span>
                                  <span>{sym} {fmtAmt(price)}</span>
                                </div>
                                {couponState.appliedCoupon && (
                                  <div className="flex justify-between text-green-600">
                                    <span>Coupon discount:</span>
                                    <span>-{sym} {fmtAmt(couponState.appliedCoupon.discountAmount)}</span>
                                  </div>
                                )}
                                {isInr && (
                                  <div className="flex justify-between text-gray-500">
                                    <span>GST (18%):</span>
                                    <span>+{sym} {fmtAmt(gst)}</span>
                                  </div>
                                )}
                                <div className="flex justify-between font-semibold border-t pt-2 mt-1">
                                  <span>Total:</span>
                                  <span>{sym} {fmtAmt(total)}</span>
                                </div>
                                {isInr && (
                                  <p className="text-xs text-gray-400">GST (18%) included. Invoice provided after payment.</p>
                                )}
                              </div>
                            )
                          })()} */}

                          {isCurrentPlan ? (
                            isPlanExpired ? (
                              <Button
                                className="w-full bg-blue-600 dark:bg-primary py-6 text-base font-semibold text-white shadow-lg transition-transform hover:scale-105 hover:bg-blue-700 dark:hover:bg-primary/90"
                                onClick={() => handlePlanClick(plan)}
                                disabled={loadingPlanId === plan.planId || isRazorpayConfigLoading}
                              >
                                {loadingPlanId === plan.planId || isRazorpayConfigLoading ? (
                                  <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                                ) : (
                                  <RefreshCw className="h-4 w-4 mr-2" />
                                )}
                                {isRazorpayConfigLoading ? "Loading..." : "Renew Plan"}
                              </Button>
                            ) : (
                              <Button
                                disabled
                                className="w-full cursor-not-allowed bg-gray-300 dark:bg-muted py-6 text-base font-semibold text-gray-600 dark:text-muted-foreground hover:bg-gray-300 dark:hover:bg-muted"
                              >
                                Current Plan
                              </Button>
                            )
                          ) : price > 0 ? (
                            <Button
                              className="w-full bg-gray-900 dark:bg-card dark:border dark:border-border py-6 text-base font-semibold text-white dark:text-foreground shadow-lg transition-transform hover:scale-105 hover:bg-gray-800 dark:hover:bg-muted"
                              onClick={() => handlePlanClick(plan)}
                              disabled={loadingPlanId === plan.planId || isRazorpayConfigLoading}
                            >
                              {loadingPlanId === plan.planId || isRazorpayConfigLoading ? (
                                <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                              ) : null}
                              {(() => {
                                const couponState = getCouponState(plan.planId)
                                const changeType = getPlanChangeType(
                                  _curPlanName,
                                  plan.name || plan.displayName,
                                  _curCycle,
                                  _newCycle
                                )
                                if (couponState.appliedCoupon) {
                                  const finalAmount = couponState.appliedCoupon.finalAmount
                                  return finalAmount === 0
                                    ? `Activate ${plan.name}`
                                    : `Pay ${getCurrencySymbol(plan.currency || 'USD')} ${finalAmount}`
                                }
                                if (changeType === 'upgrade') return `Upgrade to ${plan.name}`
                                if (changeType === 'downgrade') return `Switch to ${plan.name}`
                                return `Switch to ${plan.name}`
                              })()}
                            </Button>
                          ) : (
                            <div className="w-full py-6 text-center text-gray-500">
                              Free Plan - No Upgrade Available
                            </div>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div>
            <div className="mb-6 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-2xl font-bold text-gray-900 dark:text-foreground">Billing History</h2>
                <p className="mt-1 text-sm text-gray-600 dark:text-muted-foreground">
                  View and download your past invoices
                </p>
              </div>
              <Button
                variant="outline"
                onClick={refreshInvoices}
                disabled={invoicesLoading}
                className="flex items-center gap-2 rounded-lg border-2 border-gray-200 dark:border-border bg-white dark:bg-card px-4 py-2.5 text-sm font-semibold text-gray-900 dark:text-foreground shadow-sm transition-colors hover:border-gray-300 dark:hover:border-border/60 hover:bg-gray-50 dark:hover:bg-muted"
              >
                {invoicesLoading ? (
                  <RefreshCw className="h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4" />
                )}
                Refresh
              </Button>
            </div>

            {invoicesLoading ? (
              <div className="space-y-4">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="flex items-center justify-between p-6 border-2 border-gray-200 dark:border-border rounded-2xl bg-white dark:bg-card shadow-sm animate-pulse">
                    <div className="flex items-center gap-4">
                      <div className="p-3 bg-gray-200 dark:bg-muted rounded-xl h-13 w-13" />
                      <div className="space-y-2">
                        <div className="h-4 bg-gray-200 dark:bg-muted rounded w-24" />
                        <div className="h-3 bg-gray-200 dark:bg-muted rounded w-32" />
                        <div className="h-3 bg-gray-200 dark:bg-muted rounded w-20" />
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-right space-y-1">
                        <div className="h-6 bg-gray-200 dark:bg-muted rounded w-16" />
                        <div className="h-4 bg-gray-200 dark:bg-muted rounded w-12" />
                      </div>
                      <div className="h-10 w-10 bg-gray-200 dark:bg-muted rounded-lg" />
                    </div>
                  </div>
                ))}
              </div>
            ) : invoicesError ? (
              <div className="text-center py-8">
                <AlertCircle className="h-12 w-12 mx-auto text-red-500 mb-4" />
                <p className="text-red-600 mb-2">Failed to load invoices</p>
                <p className="text-sm text-muted-foreground mb-4">{invoicesError}</p>
                <Button variant="outline" onClick={refreshInvoices}>
                  <RefreshCw className="h-4 w-4 mr-2" />
                  Try Again
                </Button>
              </div>
            ) : invoices.length === 0 ? (
              <div className="text-center py-8">
                <Receipt className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <p className="text-muted-foreground mb-2">No invoices found</p>
                <p className="text-sm text-muted-foreground">Your invoice history will appear here once you make payments</p>
              </div>
            ) : (
              <div className="space-y-4">
                {invoices.map((invoice) => (
                  <div key={invoice.id} className="flex flex-col gap-4 rounded-2xl border-2 border-gray-200 dark:border-border bg-white dark:bg-card p-6 shadow-sm transition-all hover:border-gray-300 dark:hover:border-border/60 hover:shadow-md sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-4">
                      <div className="rounded-xl bg-gray-100 dark:bg-muted p-3">
                        <Receipt className="h-7 w-7 text-gray-700 dark:text-muted-foreground" />
                      </div>
                      <div>
                        <h3 className="font-bold text-gray-900 dark:text-foreground">{invoice.number}</h3>
                        <p className="mt-1 text-sm font-medium text-gray-600 dark:text-muted-foreground">
                          {invoice.description}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
                          <span className="text-gray-500 dark:text-muted-foreground">Invoice Date: {formatDate(invoice.dueDate)}</span>

                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <p className="text-2xl font-bold text-gray-900 dark:text-foreground">
                          {formatCurrencyWithCode(invoice.amount, invoice.currency)}
                        </p>
                        <div className={`mt-1 flex items-center justify-end gap-1.5 text-sm font-semibold ${invoice.status === 'paid' ? 'text-green-600 dark:text-green-400' :
                          invoice.status === 'pending' ? 'text-yellow-600 dark:text-yellow-400' :
                            'text-red-600 dark:text-red-400'
                          }`}>
                          {getStatusIcon(invoice.status)}
                          {invoice.status.charAt(0).toUpperCase() + invoice.status.slice(1)}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {/* Razorpay invoice button — only when a pay_xxx ID exists */}
                        {/* {invoice.paymentId && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleRazorpayDownload(invoice)}
                            disabled={downloadingRazorpayId === invoice.paymentId}
                            className="rounded-lg border-2 border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 transition-colors hover:border-blue-300 hover:bg-blue-100"
                            title="Download Razorpay invoice"
                          >
                            {downloadingRazorpayId === invoice.paymentId
                              ? <RefreshCw className="h-4 w-4 animate-spin" />
                              : <Download className="h-4 w-4 mr-1" />}
                             
                          </Button>
                        )} */}
                        {/* Standard invoice PDF */}
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleInvoiceDownload(invoice)}
                          disabled={downloadingInvoiceId === invoice.id || invoice.status === 'pending'}
                          className="rounded-lg border-2 border-gray-200 dark:border-border bg-white dark:bg-card p-2.5 transition-colors hover:border-gray-300 dark:hover:border-border/60 hover:bg-gray-50 dark:hover:bg-muted"
                          title="Download invoice PDF"
                        >
                          {downloadingInvoiceId === invoice.id
                            ? <RefreshCw className="h-5 w-5 text-gray-600 dark:text-muted-foreground animate-spin" />
                            : <Download className="h-5 w-5 text-gray-600 dark:text-muted-foreground" />}
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Tabs>
    </div>


  )
}
