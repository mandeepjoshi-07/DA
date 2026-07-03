"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { CheckCircle, AlertCircle, RefreshCw, LogOut } from "lucide-react"
import { toast } from "sonner"
import { useAuth } from "@/contexts/AuthContext"
import { useCurrentPlan } from "@/hooks/use-current-plan"
import { loadRazorpayScript, isRazorpayLoaded, getRazorpay, clearRazorpayCache } from "@/lib/razorpay-script"
import { getCurrencySymbol } from "@/lib/utils/currency-utils"
import { YEARLY_FREE_MONTHS, YEARLY_PAID_MONTHS } from "@/lib/constants/plan-constants"
import api from "@/lib/axios"

export default function PricingPage() {
  const router = useRouter()
  const { user, refreshUser, logout, logoutLoading } = useAuth() as any
  const { plan: currentPlan, loading: currentPlanLoading } = useCurrentPlan()
  const [pricingPlans, setPricingPlans] = useState<any[]>([])
  const [plansLoading, setPlansLoading] = useState(true)
  const [selectedPlan, setSelectedPlan] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [couponStates, setCouponStates] = useState<Record<string, {
    couponCode: string
    appliedCoupon: any
    couponError: string | null
    isValidatingCoupon: boolean
  }>>({})
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly')
  const [hasYearlyPlans, setHasYearlyPlans] = useState(false)
  const [razorpayKeyId, setRazorpayKeyId] = useState<string | null>(null)
  const [basicPlanFreeMonths, setBasicPlanFreeMonths] = useState<number>(0)
  const [checkoutSummary, setCheckoutSummary] = useState<{
    plan: any
    basePrice: number
    gst: number
    total: number
    cycle: string
  } | null>(null)

  // Helper function to check if a plan is free (handles null, undefined, empty string, and numeric values)
  const isFreePlan = (price: any) => {
    if (price === null || price === undefined || price === "") return true
    const numericPrice = parseFloat(price) || 0
    return numericPrice < 0.1
  }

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

  // Validate coupon code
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
        code: code.trim().toUpperCase(),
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
      if (error.response?.data?.error) errorMessage = error.response.data.error
      else if (error.request) errorMessage = "Network error. Please check your connection."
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

  // Load Razorpay script (now using global loader)
  const ensureRazorpayLoaded = async () => {
    if (!isRazorpayLoaded()) {
      return await loadRazorpayScript()
    }
    return true
  }

  // Razorpay only accepts Indian mobile numbers (+91XXXXXXXXXX or 10-digit)
  const sanitizeRazorpayPhone = (phone: string | undefined): string | undefined => {
    if (!phone) return undefined
    const clean = phone.replace(/\s+/g, '')
    if (/^\+91\d{10}$/.test(clean) || /^\d{10}$/.test(clean)) return clean
    return undefined
  }

  // Maps Razorpay payment.failed error to a user-readable message
  const getRazorpayFailureMessage = (response: any): string => {
    const err = response?.error || {}
    const reason: string = (err.reason || "").toLowerCase()
    const source: string = (err.source || "").toLowerCase()
    const description: string = err.description || ""
    if (reason.includes("mandate") || reason.includes("recurring")) {
      return "Your card does not support recurring/auto-debit. Please try a different card."
    }
    if (reason === "authentication_failed") return "Authentication failed (OTP / 3D Secure). Please try again."
    if (reason === "insufficient_funds") return "Insufficient balance. Please try a different card."
    if (reason === "payment_cancelled") return "Payment was cancelled."
    if (source === "bank" || source === "issuer") {
      return description ? `Declined by your bank: ${description}. Try a different card.` : "Declined by your bank. Try a different card."
    }
    if (description) return `Payment failed: ${description}`
    return "Payment failed. Please try a different card or contact support."
  }

  // Activate user and redirect after successful payment
  const activateAndRedirect = async (_plan: any, successMessage: string) => {
    const activationResponse = await api.post('/api/user/update-status', { isActive: true })
    if (activationResponse.status !== 200) throw new Error('Failed to activate user')
    await refreshUser()
    toast.success(successMessage)
    router.push("/onboarding")
  }

  // Handle successful recurring subscription payment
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
      await activateAndRedirect(plan, "Recurring subscription activated successfully!")
    } catch (error: any) {
      console.error("Subscription verification error:", error)
      setError(error.response?.data?.error || "Subscription verification failed. Please contact support.")
      setIsLoading(false)
    }
  }

  // Fetch Razorpay configuration
  const fetchRazorpayConfig = async () => {
    try {
      const response = await api.get('/api/config/razorpay')
      const data = response.data
      if (data.success) {
        setRazorpayKeyId(data.data.keyId)
      } else {
        console.error('Failed to fetch Razorpay config:', data.error)
      }
    } catch (error) {
      console.error('Error fetching Razorpay config:', error)
    }
  }

  // Fetch pricing plans from API
  const fetchPricingPlans = async () => {
    setPlansLoading(true)
    try {
      let currencyParam = ''

      if (user?.phone) {
        // Use phone number for currency detection
        currencyParam = `?phone=${encodeURIComponent(user.phone)}`
      } else if (user?.company?.phone) {
        // Use company phone number as fallback
        currencyParam = `?phone=${encodeURIComponent(user.company.phone)}`
      } else {
        // Fallback to default if no phone number available
        currencyParam = '?currency=USD'
      }

      const response = await api.get(`/api/plans${currencyParam}&billingCycle=${billingCycle}`)
      const data = response.data
      if (data.success) {
        let plans = data.plans || []
        setPricingPlans(plans)
        setHasYearlyPlans(data.hasYearlyPlans || false)
        setBasicPlanFreeMonths(data.basicPlanFreeMonths || 0)
      } else {
        console.warn("Failed to fetch pricing plans")
      }
    } catch (error) {
      console.error("Error fetching pricing plans:", error)
    } finally {
      setPlansLoading(false)
    }
  }

  useEffect(() => {
    fetchPricingPlans()
    ensureRazorpayLoaded()
    fetchRazorpayConfig()
  }, [currentPlan, billingCycle])

  // Reset to monthly if no yearly plans are available
  useEffect(() => {
    if (!hasYearlyPlans && billingCycle === 'yearly') {
      setBillingCycle('monthly')
    }
  }, [hasYearlyPlans, billingCycle])

  // Redirect if not authenticated
  useEffect(() => {
    console.log('user in pricing page', user)
    if (!user) {
      router.push("/auth/login")
      return
    }
  }, [user, router])

  const handlePayment = async (plan: any) => {
    try {
      setSelectedPlan(plan.planId)
      setIsLoading(true)
      setError(null)

      clearRazorpayCache()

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

      // Zero-amount: 100% coupon discount — skip gateway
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
          paymentDetails: {
            orderId: orderResponse.data.orderId,
            paymentId: orderResponse.data.paymentId,
            status: "completed",
            method: "coupon_discount",
            invoiceId: orderResponse.data.invoiceId,
          },
        })
        if (!updateResponse.data.success) throw new Error(updateResponse.data.error || "Failed to update subscription")

        await activateAndRedirect(plan, "Subscription activated successfully with your coupon!")
        return
      }

      // Coupon with partial discount: one-time order (subscriptions don't support mid-cycle discounts)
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
        const rzp = new RazorpayConstructor({
          key: razorpayKeyId,
          amount: Math.round(chargeAmount * 100),
          currency,
          name: "Duct Architect",
          description: `${plan.name} Plan - ${selectedBillingCycle} (Coupon Applied)`,
          order_id: orderResponse.data.orderId,
          prefill: { name: `${user?.firstName} ${user?.lastName}`, email: user?.email, contact: sanitizeRazorpayPhone(user?.phone) },
          retry: { enabled: false },
          handler: (response: any) => handlePaymentSuccess(response, plan),
          modal: {
            ondismiss: () => {
              setIsLoading(false)
              api.post("/api/payment/track", { planId: plan.planId, amount: finalAmount, currency, status: "cancelled" }).catch(() => {})
              toast.error("Payment was cancelled. No charges have been made.")
            },
          },
          notes: { plan: plan.planId, billingCycle: selectedBillingCycle },
          theme: { color: "#2563EB" },
        })
        rzp.on("payment.failed", (response: any) => {
          setIsLoading(false)
          setError(getRazorpayFailureMessage(response))
        })
        rzp.open()
        return
      }

      // Full-price: create recurring subscription
      const subResponse = await api.post("/api/payment/create-subscription", {
        planId: plan.planId,
        billingCycle: selectedBillingCycle,
        amount: finalAmount,
        currency,
      })
      if (!subResponse.data.success) throw new Error(subResponse.data.error || "Failed to create subscription")

      const rzp = new RazorpayConstructor({
        key: razorpayKeyId,
        subscription_id: subResponse.data.subscriptionId,
        name: "Duct Architect",
        description: `${plan.name} Plan - ${selectedBillingCycle} Recurring Subscription`,
        prefill: { name: `${user?.firstName} ${user?.lastName}`, email: user?.email, contact: sanitizeRazorpayPhone(user?.phone) },
        handler: (response: any) => handleSubscriptionSuccess(response, plan),
        modal: {
          ondismiss: () => {
            setIsLoading(false)
            api.post("/api/payment/track", { planId: plan.planId, amount: finalAmount, currency, status: "cancelled" }).catch(() => {})
            toast.error("Payment was cancelled. No charges have been made.")
          },
        },
        notes: { plan: plan.planId, billingCycle: selectedBillingCycle },
        theme: { color: "#2563EB" },
      })
      rzp.on("payment.failed", (response: any) => {
        setIsLoading(false)
        setError(getRazorpayFailureMessage(response))
      })
      rzp.open()
    } catch (error) {
      console.error("Payment error:", error)
      setError(error instanceof Error ? error.message : "Payment failed. Please try again.")
      setIsLoading(false)
    }
  }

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

      await activateAndRedirect(plan, "Subscription activated successfully!")
    } catch (error: any) {
      console.error("Payment verification error:", error)
      setError(error.response?.data?.error || error.message || "Payment verification failed")
      setIsLoading(false)
    }
  }

  // Handle Basic Plan free trial activation
  const handleBasicTrialActivation = async (plan: any) => {
    try {
      setSelectedPlan(plan.planId)
      setIsLoading(true)
      setError(null)

      // Track trial activation attempt
      if (typeof window !== 'undefined' && (window as any).gtag) {
        (window as any).gtag('event', 'start_trial', {
          plan_name: plan.name,
          trial_months: plan.freeTrialMonths || 0
        })
      }

      const selectedBillingCycle = (hasYearlyPlans && billingCycle === 'yearly') ? 'Yearly' : 'Monthly'
      const response = await api.post('/api/plans/activate-trial', {
        planId: plan.planId,
        billingCycle: selectedBillingCycle,
      })
      const data = response.data

      if (data.success) {
        await activateAndRedirect(plan, data.message || "Free trial activated successfully!")
      } else {
        throw new Error(data.error || "Failed to activate free trial")
      }
    } catch (error) {
      console.error("Trial activation error:", error)
      setError(error instanceof Error ? error.message : "Failed to activate free trial")
    } finally {
      setIsLoading(false)
    }
  }

  const handleFreePlan = async () => {
    try {
      setSelectedPlan("free")
      setIsLoading(true)
      setError(null)

      // Find the free plan ID from the plans API
      const plansResponse = await api.get("/api/plans")
      const plansData = plansResponse.data

      let freePlanId = null
      if (plansData.success && plansData.plans) {
        const freePlan = plansData.plans.find((p: any) =>
          isFreePlan(p.monthlyPrice) || isFreePlan(p.price)
        )
        freePlanId = freePlan?.planId
      }

      // Update company to free plan
      const response = await api.post("/api/subscription/update", {
        planId: freePlanId || "free",
      })
      const data = response.data

      if (data.success) {
        await activateAndRedirect({ planId: freePlanId }, "Free plan activated successfully!")
      } else {
        throw new Error(data.error || "Failed to activate free plan")
      }
    } catch (error) {
      console.error("Free plan activation error:", error)
      setError(error instanceof Error ? error.message : "Failed to activate free plan")
    } finally {
      setIsLoading(false)
    }
  }

  // Show GST popup for paid INR plans, otherwise proceed directly
  const handlePlanClick = (plan: any) => {
    if (isFreePlan(plan.monthlyPrice)) {
      handleFreePlan()
      return
    }
    if (plan.hasFreeTrial && (plan.freeTrialMonths > 0 || plan.freeTrialDays > 0)) {
      handleBasicTrialActivation(plan)
      return
    }
    const isInr = (plan.currency || 'INR').toUpperCase() === 'INR'
    const couponState = getCouponState(plan.planId)
    const basePrice = (hasYearlyPlans && billingCycle === 'yearly')
      ? (plan.yearlyPrice || plan.monthlyPrice || 0)
      : (plan.monthlyPrice || 0)
    const afterCoupon = couponState.appliedCoupon ? couponState.appliedCoupon.finalAmount : basePrice
    const gst = isInr ? Math.round(afterCoupon * 0.18 * 100) / 100 : 0
    const total = Math.round((afterCoupon + gst) * 100) / 100
    const cycle = (hasYearlyPlans && billingCycle === 'yearly') ? 'Yearly' : 'Monthly'

    if (isInr && gst > 0) {
      setCheckoutSummary({ plan, basePrice: afterCoupon, gst, total, cycle })
    } else {
      handlePayment(plan)
    }
  }

  // Show loading if user data is not loaded yet or current plan is loading
  if (!user || currentPlanLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  return (
    <>
    {/* GST Checkout Summary Dialog */}
    {checkoutSummary && (
      <Dialog open onOpenChange={() => setCheckoutSummary(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold">Order Summary</DialogTitle>
            <DialogDescription>Review your charges before proceeding to payment.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="text-sm font-medium text-gray-700">
              {checkoutSummary.plan.name} Plan — {checkoutSummary.cycle}
            </div>
            <div className="rounded-lg border border-gray-200 bg-gray-50 p-4 space-y-2 text-sm">
              <div className="flex justify-between text-gray-600">
                <span>Base price</span>
                <span>₹{checkoutSummary.basePrice.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>
              <div className="flex justify-between text-gray-500">
                <span>GST (18%)</span>
                <span>+ ₹{checkoutSummary.gst.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>
              <div className="flex justify-between font-bold text-gray-900 border-t border-gray-200 pt-2 mt-1 text-base">
                <span>Total payable</span>
                <span>₹{checkoutSummary.total.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>
            </div>
            <p className="text-xs text-gray-400">GST at 18% is applicable for Indian users as per government regulations. A GST invoice will be provided after payment.</p>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setCheckoutSummary(null)}>Cancel</Button>
            <Button
              className="bg-blue-600 text-white hover:bg-blue-700"
              disabled={isLoading}
              onClick={() => {
                const plan = checkoutSummary.plan
                setCheckoutSummary(null)
                handlePayment(plan)
              }}
            >
              {isLoading ? <RefreshCw className="h-4 w-4 mr-2 animate-spin" /> : null}
              Confirm & Pay ₹{checkoutSummary.total.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    )}
    <div className="min-h-screen bg-gray-50">
      <div className="flex justify-end p-4">
        <Button
          variant="ghost"
          size="sm"
          onClick={logout}
          disabled={logoutLoading}
          className="text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white dark:hover:bg-gray-700"
        >
          <LogOut className="h-4 w-4 mr-2" />
          {logoutLoading ? "Logging out..." : "Logout"}
        </Button>
      </div>
      <div className="flex items-center justify-center pb-7 px-4">
        <div className="max-w-6xl w-full">
          {/* Header */}
          <div className="text-center mb-12">
            <div className="flex items-center justify-center gap-2 mb-4">
              <img src="/logo.png" alt="Duct Architect Logo" className="h-8 w-auto" />
            </div>
            <h1 className="text-4xl font-bold text-gray-900 mb-4">Plans & Pricing</h1>
            <p className="text-xl text-gray-600 mb-8">
              Select the perfect plan for your HVAC business needs
            </p>

            {/* Billing Toggle - Only show if yearly plans are available */}
            {hasYearlyPlans && (
              <div className="flex items-center justify-center mb-8">
                <div className="bg-gray-100 p-1 rounded-lg">
                  <button
                    onClick={() => setBillingCycle('monthly')}
                    className={`px-6 py-2 rounded-md text-sm font-medium transition-all ${billingCycle === 'monthly'
                        ? 'bg-white text-gray-900 shadow-sm'
                        : 'text-gray-600 hover:text-gray-900'
                      }`}
                  >
                    Monthly
                  </button>
                  <button
                    onClick={() => setBillingCycle('yearly')}
                    className={`px-6 py-2 rounded-md text-sm font-medium transition-all relative ${billingCycle === 'yearly'
                        ? 'bg-white text-gray-900 shadow-sm'
                        : 'text-gray-600 hover:text-gray-900'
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

          {/* Error Message */}
          {error && (
            <Alert variant="destructive" className="mb-8">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* Pricing Cards */}
          {plansLoading ? (
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
              <p className="text-gray-600">Loading pricing plans...</p>
            </div>
          ) : pricingPlans.length === 0 ? (
            <div className="text-center">
              <p className="text-gray-600">No upgrade plans available at the moment.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {pricingPlans.map((plan) => (
                <Card
                  key={plan.planId}
                  className={`relative transition-all duration-200 flex flex-col ${selectedPlan === plan.planId
                    ? "border-blue-500 bg-blue-50 ring-2 ring-blue-200 scale-105"
                    : "border-gray-200 hover:border-gray-300 hover:shadow-lg"
                    } ${isLoading ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
                  onClick={() => !isLoading && setSelectedPlan(plan.planId)}
                >
                  {plan.popular && (
                    <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                      <span className="bg-blue-500 text-white text-sm px-4 py-1 rounded-full font-medium">
                        Most Popular
                      </span>
                    </div>
                  )}

                  {/* Free Trial Badge for Basic Plan */}
                  {plan.hasFreeTrial && (plan.freeTrialMonths > 0 || plan.freeTrialDays > 0) && (
                    <div className="absolute -top-3 right-4">
                      <span className="bg-green-500 text-white text-xs px-3 py-1 rounded-full font-medium">
                        {plan.freeTrialText}
                      </span>
                    </div>
                  )}

                  <CardHeader className="text-center pb-4">
                    <CardTitle className="text-2xl font-bold truncate" title={plan.name}>{plan.name}</CardTitle>
                    <div className="mt-4">
                      {(() => {
                        // Get the actual price based on billing cycle and currency
                        let actualPrice = 0
                        let currency = getCurrencySymbol(plan.currency || 'USD')
                        
                        // Use multi-currency pricing if available
                        if (plan.pricing && plan.pricing.length > 0) {
                          const targetCurrency = plan.currency || 'USD'
                          const pricing = plan.pricing.find((p: any) => p.currency === targetCurrency)
                          if (pricing) {
                            actualPrice = pricing.price
                            currency = getCurrencySymbol(targetCurrency)
                          } else {
                            // Fallback to first available pricing
                            actualPrice = plan.pricing[0].price
                            currency = getCurrencySymbol(plan.pricing[0].currency)
                          }
                        } else {
                          // Fallback to old pricing structure
                          actualPrice = (hasYearlyPlans && billingCycle === 'yearly')
                            ? (plan.yearlyPrice || plan.monthlyPrice || plan.price || 0)
                            : (plan.monthlyPrice || plan.price || 0)
                        }
                        
                        // Check if marketing discount should be shown
                        const showDiscount = plan.showMarketingDiscount && plan.marketingDiscountPercent && plan.marketingDiscountPercent > 0
                        
                        if (isFreePlan(actualPrice)) {
                          return <span className="text-4xl font-bold text-blue-600">Free</span>
                        }
                        
                        const cycleLabel = (hasYearlyPlans && billingCycle === 'yearly') ? 'year' : 'month'

                        if (showDiscount) {
                          const crossedOutPrice = actualPrice + (actualPrice * plan.marketingDiscountPercent / 100)
                          return (
                            <div>
                              <div className="flex items-baseline justify-center gap-1 flex-wrap">
                                <span className="text-2xl text-red-400 line-through">
                                  {currency} {crossedOutPrice.toFixed(0)}
                                </span>
                                <span className="text-4xl font-bold text-blue-600">
                                  {currency} {actualPrice}
                                </span>
                                <span className="text-lg text-gray-500">/{cycleLabel}</span>
                              </div>
                              {(plan.currency || 'INR').toUpperCase() === 'INR' && (
                                <div className="text-xs text-gray-400 mt-1">+ 18% GST applicable at checkout</div>
                              )}
                            </div>
                          )
                        }

                        return (
                          <div>
                            <div className="flex items-baseline justify-center gap-1">
                              <span className="text-4xl font-bold text-blue-600">
                                {currency} {actualPrice}
                              </span>
                              <span className="text-lg text-gray-500">/{cycleLabel}</span>
                            </div>
                            {(plan.currency || 'INR').toUpperCase() === 'INR' && (
                              <div className="text-xs text-gray-400 mt-1">+ 18% GST applicable at checkout</div>
                            )}
                          </div>
                        )
                      })()}
                    </div>
                    <CardDescription className="text-base mt-2 overflow-hidden" title={plan.description} style={{
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      maxHeight: '3em'
                    }}>
                      {plan.description}
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="pt-0 flex flex-col justify-between h-full">
                    {/* Features */}
                    {plan.features && plan.features.length > 0 && (
                      <ul className="space-y-3 mb-6">
                        {plan.features.map((feature: any, index: number) => (
                          <li key={index} className="flex items-start">
                            <CheckCircle className="h-5 w-5 text-green-500 mr-3 flex-shrink-0 mt-0.5" />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="text-sm text-gray-700 truncate flex-1">
                                  {typeof feature === 'object' ? feature.name : feature}
                                </span>
                                {typeof feature === 'object' && feature.limit !== undefined && (
                                  <span 
                                    className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800 flex-shrink-0 max-w-20 truncate" 
                                    title={feature.limit === null || feature.limit === undefined ? 'Unlimited' : `Limit: ${feature.limit}`}
                                  >
                                    {(() => {
                                      const limitText = feature.limit === null || feature.limit === undefined ? 'Unlimited' : `Limit: ${feature.limit}`
                                      return limitText.length > 12 ? `${limitText.substring(0, 12)}...` : limitText
                                    })()}
                                  </span>
                                )}
                              </div>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}

                    {/* Limitations */}
                    {plan.limitations && plan.limitations.length > 0 && (
                      <div className="mb-6">
                        <h4 className="text-sm font-medium text-gray-900 mb-2">Limitations:</h4>
                        <ul className="space-y-1">
                          {plan.limitations.map((limitation: any, index: number) => (
                            <li key={index} className="text-sm text-gray-500 flex items-start">
                              <span className="mr-2">•</span>
                              <span>{limitation}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                   

                    <div>

                      {/* Coupon Section - Only for paid plans */}
                      {!isFreePlan(plan.monthlyPrice) && (() => {
                        const couponState = getCouponState(plan.planId)
                        return (
                          <div className="mb-4">
                            {!couponState.appliedCoupon ? (
                              <div className="space-y-2">
                                <div className="flex gap-2">
                                  <Input
                                    type="text"
                                    placeholder="Enter coupon code"
                                    value={couponState.couponCode}
                                    onChange={(e) => updateCouponState(plan.planId, { couponCode: e.target.value })}
                                    className="flex-1"
                                    disabled={couponState.isValidatingCoupon}
                                  />
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => validateCoupon(couponState.couponCode, plan)}
                                    disabled={couponState.isValidatingCoupon || !couponState.couponCode.trim()}
                                  >
                                    {couponState.isValidatingCoupon ? "..." : "Apply"}
                                  </Button>
                                </div>
                                {couponState.couponError && (
                                  <p className="text-sm text-red-500">{couponState.couponError}</p>
                                )}
                              </div>
                            ) : (
                              <div className="bg-green-50 border border-green-200 rounded-lg p-3">
                                <div className="flex items-center justify-between">
                                  <div>
                                    <p className="text-sm font-medium text-green-800">
                                      Coupon Applied: {couponState.appliedCoupon.coupon.code}
                                    </p>
                                    <p className="text-xs text-green-600">
                                      {couponState.appliedCoupon.coupon.type === 'percentage'
                                        ? `${couponState.appliedCoupon.coupon.value}% off`
                                        : `${getCurrencySymbol(plan.currency || 'USD')} ${couponState.appliedCoupon.coupon.value} off`
                                      }
                                    </p>
                                  </div>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => removeCoupon(plan.planId)}
                                    className="text-green-600 hover:text-green-800"
                                  >
                                    Remove
                                  </Button>
                                </div>
                              </div>
                            )}
                          </div>
                        )
                      })()}


                      {/* Action Button */}
                      <Button
                        className="w-full"
                        size="lg"
                        disabled={isLoading && selectedPlan === plan.planId}
                        onClick={(e) => {
                          e.stopPropagation()
                          handlePlanClick(plan)
                        }}
                      >
                        {isLoading && selectedPlan === plan.planId ? (
                          "Processing..."
                        ) : isFreePlan(plan.monthlyPrice) ? (
                          "Get Started Free"
                        ) : plan.hasFreeTrial && (plan.freeTrialMonths > 0 || plan.freeTrialDays > 0) ? (
                          "Start Free Trial"
                        ) : (
                          (() => {
                            const couponState = getCouponState(plan.planId)
                            return couponState.appliedCoupon
                              ? `Pay ${getCurrencySymbol(plan.currency || 'USD')} ${couponState.appliedCoupon.finalAmount}`
                              : `Choose ${plan.name}`
                          })()
                        )}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {/* Basic Plan Free Trial Highlight */}
          {/* {basicPlanFreeMonths > 0 && (
            <div className="mt-12 text-center">
              <div className="bg-gradient-to-r from-green-50 to-blue-50 border border-green-200 rounded-lg p-6 max-w-2xl mx-auto">
                <div className="flex items-center justify-center gap-2 mb-4">
                  <CheckCircle className="h-6 w-6 text-green-500" />
                  <h3 className="text-xl font-semibold text-gray-900">
                    Special Offer: {basicPlanFreeMonths}-Month Free Trial!
                  </h3>
                </div>
                <p className="text-gray-600 mb-4">
                  New users get {basicPlanFreeMonths} month{basicPlanFreeMonths !== 1 ? 's' : ''} of our Basic Plan absolutely free. 
                  No credit card required - start building your HVAC projects today!
                </p>
                <div className="flex items-center justify-center gap-4 text-sm text-gray-500">
                  <span>✓ Full Basic Plan features</span>
                  <span>✓ No credit card required</span>
                  <span>✓ Cancel anytime</span>
                </div>
              </div>
            </div>
          )} */}

          {/* Footer */}
          {/* <div className="text-center mt-12">
            <p className="text-gray-600 mb-4">
            </p>
            <p className="text-sm text-gray-500">
              Need help choosing? <a href="/contact" className="text-blue-600 hover:underline">Contact our sales team</a>
            </p>
          </div> */}
        </div>
      </div>
    </div>
    </>
  )
}
