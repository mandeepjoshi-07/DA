import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { requireAuth } from "@/lib/auth"
import { getBasicPlanFreeMonths, getBasicPlanFreeTrialDays } from "@/lib/utils/system-settings"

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

    // Get company details
    const company = await prisma.company.findUnique({
      where: { id: user.companyId },
      select: {
        id: true,
        subscriptionPlan: true,
        planId: true,
        status: true,
        trialStartDate: true,
        trialEndDate: true,
        isFreeTrial: true,
        createdAt: true
      }
    })

    if (!company) {
      return NextResponse.json({ success: false, error: "Company not found" }, { status: 404 })
    }

    // Check eligibility for free trial
    const isNewUser = !company.planId && company.subscriptionPlan === "Pending"
    const hasNeverHadTrial = !company.trialStartDate && !company.isFreeTrial

    if (!isNewUser || !hasNeverHadTrial) {
      return NextResponse.json(
        {
          success: false,
          error: "Free trial is only available for new users who haven't activated any plan yet"
        },
        { status: 400 }
      )
    }

    // Parse planId and billingCycle from request body
    let requestedPlanId: string | null = null
    let requestedBillingCycle = "Monthly"
    try {
      const body = await request.json()
      requestedPlanId = body?.planId || null
      if (body?.billingCycle) {
        const bc = String(body.billingCycle).toLowerCase()
        requestedBillingCycle = (bc === "yearly" || bc === "annual") ? "Yearly" : "Monthly"
      }
    } catch {
      // body may be empty — fall back to defaults
    }

    // Look up the requested plan, or fall back to Basic plan
    let targetPlan: any = null

    if (requestedPlanId) {
      targetPlan = await prisma.plan.findFirst({
        where: { id: requestedPlanId, isActive: true },
        include: { pricing: true }
      })
    }

    // If no plan found by ID, default to Basic plan
    if (!targetPlan) {
      targetPlan = await prisma.plan.findFirst({
        where: {
          OR: [
            { name: "basic" },
            { name: "Basic" },
            { displayName: "Basic" }
          ],
          isActive: true
        },
        include: { pricing: true }
      })
    }

    if (!targetPlan) {
      return NextResponse.json({ success: false, error: "Plan not found" }, { status: 404 })
    }

    const isBasicPlan = targetPlan.name.toLowerCase().includes("basic")

    // Determine trial duration:
    // - For Basic plan: use global system settings (backward compat)
    // - For other plans: use per-plan freeTrialDays / freeMonthsPeriod fields
    let freeTrialDays: number
    let freeTrialMonths: number

    if (isBasicPlan) {
      const [sysMonths, sysDays] = await Promise.all([
        getBasicPlanFreeMonths(),
        getBasicPlanFreeTrialDays(),
      ])
      freeTrialDays = sysDays
      freeTrialMonths = sysMonths
    } else {
      freeTrialDays = targetPlan.freeTrialDays ?? 0
      freeTrialMonths = targetPlan.freeMonthsPeriod ?? 0
    }

    const usingDays = freeTrialDays > 0
    if (!usingDays && freeTrialMonths <= 0) {
      return NextResponse.json(
        { success: false, error: "Free trial is currently disabled for this plan" },
        { status: 400 }
      )
    }

    // Calculate trial dates
    const trialStartDate = new Date()
    const trialEndDate = new Date(trialStartDate)
    if (usingDays) {
      trialEndDate.setDate(trialEndDate.getDate() + freeTrialDays)
    } else {
      trialEndDate.setMonth(trialEndDate.getMonth() + freeTrialMonths)
    }

    // Update company with selected plan and trial information
    const updatedCompany = await prisma.company.update({
      where: { id: user.companyId },
      data: {
        subscriptionPlan: targetPlan.displayName || targetPlan.name,
        planId: targetPlan.id,
        billingCycle: requestedBillingCycle,
        status: "Active",
        isFreeTrial: true,
        trialStartDate: trialStartDate,
        trialEndDate: trialEndDate
      }
    })

    // Create subscription payment record for the trial
    await prisma.subscriptionPayment.create({
      data: {
        companyId: user.companyId,
        amount: 0,
        currency: "USD",
        status: "completed",
        paymentId: null,
        orderId: null,
        subscriptionPlan: targetPlan.displayName || targetPlan.name,
        billingCycle: requestedBillingCycle,
        startDate: trialStartDate,
        endDate: trialEndDate,
        paymentMethod: "free_trial",
        paymentDetails: JSON.stringify({
          type: "free_trial",
          planId: targetPlan.id,
          trialDays: usingDays ? freeTrialDays : 0,
          trialMonths: usingDays ? 0 : freeTrialMonths,
          activatedAt: trialStartDate.toISOString()
        })
      }
    })

    const daysRemaining = Math.ceil((trialEndDate.getTime() - trialStartDate.getTime()) / (1000 * 60 * 60 * 24))
    const trialLabel = usingDays
      ? `${freeTrialDays}-day`
      : `${freeTrialMonths}-month`

    return NextResponse.json({
      success: true,
      message: `${trialLabel} free trial activated successfully!`,
      data: {
        company: {
          id: updatedCompany.id,
          subscriptionPlan: updatedCompany.subscriptionPlan,
          planId: updatedCompany.planId,
          status: updatedCompany.status,
          isFreeTrial: updatedCompany.isFreeTrial,
          trialStartDate: updatedCompany.trialStartDate,
          trialEndDate: updatedCompany.trialEndDate
        },
        trial: {
          freeTrialDays: usingDays ? freeTrialDays : 0,
          freeTrialMonths: usingDays ? 0 : freeTrialMonths,
          trialStartDate,
          trialEndDate,
          daysRemaining,
        }
      }
    })
  } catch (error) {
    console.error("Free trial activation error:", error)
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}
