import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { requireAuth } from "@/lib/auth"
import { getBasicPlanFreeMonths } from "@/lib/utils/system-settings"

export async function GET(request: NextRequest) {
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

    // Get Basic Plan details
    const basicPlan = await prisma.plan.findFirst({
      where: {
        OR: [
          { name: "basic" },
          { name: "Basic" },
          { displayName: "Basic" }
        ]
      },
      include: {
        pricing: true
      }
    })

    // Get configurable free trial duration from Super Admin settings
    const freeTrialMonths = await getBasicPlanFreeMonths()

    // Check if user is eligible for free trial
    const isNewUser = !company.planId && company.subscriptionPlan === "Free"
    const hasNeverHadTrial = !company.trialStartDate && !company.isFreeTrial
    const isEligibleForTrial = isNewUser && hasNeverHadTrial

    // Check current trial status
    let trialStatus = "not_started"
    let daysRemaining = null
    
    if (company.isFreeTrial && company.trialEndDate) {
      const now = new Date()
      const endDate = new Date(company.trialEndDate)
      
      if (now > endDate) {
        trialStatus = "expired"
      } else {
        trialStatus = "active"
        daysRemaining = Math.ceil((endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
      }
    } else if (company.trialStartDate && !company.isFreeTrial) {
      trialStatus = "completed"
    }

    return NextResponse.json({
      success: true,
      data: {
        company: {
          id: company.id,
          currentPlan: company.subscriptionPlan,
          planId: company.planId,
          status: company.status,
          isFreeTrial: company.isFreeTrial,
          trialStartDate: company.trialStartDate,
          trialEndDate: company.trialEndDate
        },
        basicPlan: basicPlan ? {
          id: basicPlan.id,
          name: basicPlan.name,
          displayName: basicPlan.displayName,
          description: basicPlan.description,
          pricing: basicPlan.pricing
        } : null,
        trial: {
          freeTrialMonths,
          isEligibleForTrial,
          trialStatus,
          daysRemaining,
          ctaText: `Get ${freeTrialMonths} Month${freeTrialMonths !== 1 ? 's' : ''} Free Trial`
        }
      }
    })
  } catch (error) {
    console.error("Trial info fetch error:", error)
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}