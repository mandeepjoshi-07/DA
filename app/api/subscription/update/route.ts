import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { requireAuth } from "@/lib/auth"
import { getBasicPlanFreeMonths } from "@/lib/utils/system-settings"
import { YEARLY_TOTAL_MONTHS } from "@/lib/constants/plan-constants"

export async function POST(request: NextRequest) {
  try {
    // Get authenticated user
    const user = await requireAuth(request)
    if (!user || user instanceof Response) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    // Check if user has company
    if (!user.companyId) {
      return NextResponse.json({ success: false, error: "User company not found" }, { status: 404 })
    }

    // Parse request body
    const body = await request.json()
    const { plan, planId, paymentDetails, billingCycle } = body as any

    if (!plan && !planId) {
      return NextResponse.json(
        { success: false, error: "Plan or planId is required" },
        { status: 400 }
      )
    }

    // Get plan details from Plan table
    let planDetails = null
    let actualPlanId = planId

    if (planId) {
      // If planId is provided, get plan details from Plan table
      planDetails = await prisma.plan.findUnique({
        where: { id: planId },
        include: {
          pricing: true
        }
      })
      
      if (!planDetails) {
        return NextResponse.json(
          { success: false, error: "Plan not found" },
          { status: 404 }
        )
      }
    } else if (plan) {
      // If plan name is provided, find the plan by name
      planDetails = await prisma.plan.findFirst({
        where: {
          name: {
            in: [plan, plan.toLowerCase()]
          }
        },
        include: {
          pricing: true
        }
      })
      
      if (planDetails) {
        actualPlanId = planDetails.id
      }
    }

    // Fallback to legacy plan mapping if plan not found in Plan table
    const subscriptionPlan = planDetails?.displayName || (plan === "free" ? "Free" : plan === "professional" ? "Professional" : "Enterprise")
    
    // Get current company subscription
    const company = await prisma.company.findUnique({
      where: { id: user.companyId },
      select: {
        subscriptionPlan: true,
        planId: true,
        billingCycle: true
      }
    })

    if (!company) {
      return NextResponse.json(
        { success: false, error: "Company not found" },
        { status: 404 }
      )
    }

    // Check if this is a downgrade (plan tier or billing cycle)
    const planHierarchy: Record<string, number> = {
      "Starter": 1,
      "Free": 1,
      "Professional": 2,
      "Enterprise": 3
    }

    const currentPlanLevel = planHierarchy[company.subscriptionPlan] || 0
    const newPlanLevel = planHierarchy[subscriptionPlan] || 0
    const isPlanTierDowngrade = newPlanLevel < currentPlanLevel

    // Check billing cycle downgrade (Yearly → Monthly is a downgrade)
    const billingCycleHierarchy: Record<string, number> = {
      "Monthly": 1,
      "Yearly": 2,
      "Annual": 2
    }

    // Get current subscription to check billing cycle
    const currentSubscription = await prisma.subscriptionPayment.findFirst({
      where: {
        companyId: user.companyId,
        status: "completed"
      },
      orderBy: {
        endDate: "desc"
      }
    })

    const currentBillingCycle = currentSubscription?.billingCycle || (company as any).billingCycle || "Monthly"
    const newBillingCycle = billingCycle || currentBillingCycle
    const currentCycleLevel = billingCycleHierarchy[currentBillingCycle] || 1
    const newCycleLevel = billingCycleHierarchy[newBillingCycle] || 1
    const isBillingCycleDowngrade = newCycleLevel < currentCycleLevel

    // Only restrict if it's a downgrade (plan tier OR billing cycle) and period hasn't ended
    // Note: If plan tier is same but billing cycle changes, only restrict if it's a downgrade (Yearly → Monthly)
    // Monthly → Yearly with same plan tier is allowed (upgrade in billing cycle)
    if ((isPlanTierDowngrade || isBillingCycleDowngrade) && currentSubscription && currentSubscription.endDate) {
      const periodEnd = new Date(currentSubscription.endDate)
      const now = new Date()

      // If current period hasn't ended, block the downgrade
      if (now < periodEnd) {
        const formattedEndDate = periodEnd.toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'long',
          day: 'numeric'
        })

        let errorMessage = "Plan switches are only available at the end of your current billing period"
        if (isPlanTierDowngrade && isBillingCycleDowngrade) {
          errorMessage = "Plan and billing cycle switches are only available at the end of your current billing period"
        } else if (isPlanTierDowngrade) {
          errorMessage = "Plan switches are only available at the end of your current billing period"
        } else if (isBillingCycleDowngrade) {
          errorMessage = "Billing cycle switches (Yearly to Monthly) are only available at the end of your current billing period"
        }

        return NextResponse.json(
          {
            success: false,
            error: errorMessage,
            periodEnd: formattedEndDate,
            periodEndISO: periodEnd.toISOString()
          },
          { status: 409 }
        )
      }
    }

    const companyStatus = paymentDetails ? "Active" : (plan === "free" || (planDetails && planDetails.pricing.length === 0) ? "Active" : "Pending")

    // Determine the canonical billing cycle string to persist on the company
    const companyCycle = (newBillingCycle || "").toLowerCase()
    const companyBillingCycle = (companyCycle === "yearly" || companyCycle === "annual") ? "Yearly" : "Monthly"

    // Update company subscription
    const updatedCompany = await prisma.company.update({
      where: { id: user.companyId },
      data: {
        subscriptionPlan,
        planId: actualPlanId,
        billingCycle: companyBillingCycle,
        status: companyStatus,
      },
    })

    // Create or update subscription payment record
    const isFreePlan = plan === "free" || (planDetails && planDetails.pricing.length === 0)
    
    if (!isFreePlan) {
      // Get plan pricing - use first pricing entry or fallback to legacy prices
      let planAmount = 0
      let planCurrency = "USD"
      
      if (planDetails && planDetails.pricing.length > 0) {
        // Use the first pricing entry (could be enhanced to select by currency)
        const firstPricing = planDetails.pricing[0]
        planAmount = Number(firstPricing.price)
        planCurrency = firstPricing.currency
      } else {
        // Fallback to legacy pricing
        const planPrices = {
          professional: 100,
          enterprise: 200,
        }
        planAmount = planPrices[plan as keyof typeof planPrices] || 0
        planCurrency = "INR" // Legacy default
      }
      
      // Check if this is a new subscription (no existing payment records)
      const existingPayments = await prisma.subscriptionPayment.findMany({
        where: { companyId: user.companyId },
        orderBy: { createdAt: 'desc' }
      })
      
      const isNewSubscription = existingPayments.length === 0
      let paymentStatus = paymentDetails ? "completed" : "initiated"
      const paymentId = paymentDetails?.paymentId || null
      const orderId = paymentDetails?.orderId || null
      
      // Calculate subscription dates based on billing cycle
      const startDate = new Date()
      const endDate = new Date(startDate)
      
      // Determine billing cycle
      let cycle = (billingCycle || "").toString().toLowerCase()
      if (!cycle) {
        cycle = "monthly"
      }
      
      // Apply free trial logic for new subscriptions without payment
      if (isNewSubscription && !paymentDetails) {
        const planName = (plan || planDetails?.name || "").toLowerCase()
        
        if (planName.includes("basic")) {
          // Basic plan gets configurable free months from Super Admin settings
          const freeMonths = await getBasicPlanFreeMonths()
          endDate.setMonth(endDate.getMonth() + freeMonths)
          paymentStatus = "completed"
        } else {
          // Use per-plan configured trial duration
          const perPlanDays: number = planDetails?.freeTrialDays ?? 0
          const perPlanMonths: number = planDetails?.freeMonthsPeriod ?? 0
          const hasTrial = planDetails?.enableFreeTrial === true || perPlanDays > 0 || perPlanMonths > 0

          if (!hasTrial) {
            // No free trial configured — use regular billing cycle, keep paymentStatus as "initiated"
            if (cycle === "yearly" || cycle === "year") {
              endDate.setMonth(endDate.getMonth() + YEARLY_TOTAL_MONTHS)
            } else {
              endDate.setMonth(endDate.getMonth() + 1)
            }
          } else if (perPlanDays > 0) {
            endDate.setDate(endDate.getDate() + perPlanDays)
            paymentStatus = "completed"
          } else {
            endDate.setMonth(endDate.getMonth() + perPlanMonths)
            paymentStatus = "completed"
          }
        }
      } else {
        // Regular billing cycle calculation
        if (cycle === "yearly" || cycle === "year") {
          endDate.setMonth(endDate.getMonth() + YEARLY_TOTAL_MONTHS) // 12 months validity
        } else {
          endDate.setMonth(endDate.getMonth() + 1)
        }
      }
      
      // Check if subscription payment already exists.
      // When paymentId is provided (post-payment), find by paymentId first so we
      // don't accidentally overwrite a different record and hit the unique constraint.
      let existingPayment = null
      if (paymentId) {
        existingPayment = await prisma.subscriptionPayment.findUnique({
          where: { paymentId }
        })
      }
      if (!existingPayment) {
        existingPayment = await prisma.subscriptionPayment.findFirst({
          where: { companyId: user.companyId },
          orderBy: { createdAt: 'desc' }
        })
      }

      if (existingPayment) {
        // If not provided in request, derive from existing record
        if (!billingCycle && existingPayment.billingCycle) {
          cycle = existingPayment.billingCycle.toLowerCase()
          if (cycle === "yearly" || cycle === "year") {
            endDate.setFullYear(endDate.getFullYear() + 1)
          } else {
            endDate.setMonth(endDate.getMonth() + 1)
          }
        }
        // Update existing payment
        await prisma.subscriptionPayment.update({
          where: { id: existingPayment.id },
          data: {
            amount: planAmount,
            currency: planCurrency,
            status: paymentStatus,
            paymentId: paymentId,
            orderId: orderId,
            subscriptionPlan: subscriptionPlan,
            billingCycle: cycle === "yearly" || cycle === "year" ? "Yearly" : "Monthly",
            startDate: paymentStatus === "completed" ? startDate : existingPayment.startDate,
            endDate: paymentStatus === "completed" ? endDate : existingPayment.endDate,
            paymentMethod: paymentDetails ? "razorpay" : existingPayment.paymentMethod,
            paymentDetails: paymentDetails ? JSON.stringify(paymentDetails) : existingPayment.paymentDetails,
          },
        })
      } else {
        // Create new payment record
        await prisma.subscriptionPayment.create({
          data: {
            companyId: user.companyId,
            amount: planAmount,
            currency: planCurrency,
            status: paymentStatus,
            paymentId: paymentId,
            orderId: orderId,
            subscriptionPlan: subscriptionPlan,
            billingCycle: cycle === "yearly" || cycle === "year" ? "Yearly" : "Monthly",
            startDate: paymentStatus === "completed" ? startDate : new Date(),
            endDate: paymentStatus === "completed" ? endDate : null,
            paymentMethod: paymentDetails ? "razorpay" : null,
            paymentDetails: paymentDetails ? JSON.stringify(paymentDetails) : null,
          },
        })
      }
    }

    return NextResponse.json({
      success: true,
      message: "Subscription updated successfully",
      company: updatedCompany,
    })
  } catch (error) {
    console.error("Subscription update error:", error)
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}
