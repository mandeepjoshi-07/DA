import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import { prisma } from "@/lib/db"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      )
    }

    // Get company details
    const company = await prisma.company.findUnique({
      where: { id: user.companyId! },
      select: {
        id: true,
        subscriptionPlan: true,
        status: true
      }
    })

    if (!company) {
      return NextResponse.json(
        { success: false, error: "Company not found" },
        { status: 404 }
      )
    }

    // Check payment status
    const freePlans = ["free", "Free", "Starter", "starter"]
    const isFreePlan = freePlans.includes(company.subscriptionPlan)
    
    // If company status is Pending, payment is required
    if (company.status === "Pending") {
      return NextResponse.json({
        success: false,
        paymentRequired: true,
        reason: "Account setup incomplete",
        subscriptionPlan: company.subscriptionPlan,
        companyId: company.id
      })
    }
    
    // For non-free plans, check if there's a completed payment
    if (!isFreePlan) {
      // Check if there's a completed subscription payment for this company
      const completedPayment = await prisma.subscriptionPayment.findFirst({
        where: {
          companyId: company.id,
          status: "completed"
        },
        orderBy: {
          createdAt: "desc"
        }
      })

      if (!completedPayment) {
        return NextResponse.json({
          success: false,
          paymentRequired: true,
          reason: "Payment required for subscription",
          subscriptionPlan: company.subscriptionPlan,
          companyId: company.id
        })
      }
      
      // Additional check: if payment exists but is for a different plan, require new payment
      const currentPlanPayment = await prisma.subscriptionPayment.findFirst({
        where: {
          companyId: company.id,
          subscriptionPlan: company.subscriptionPlan,
          status: "completed"
        },
        orderBy: {
          createdAt: "desc"
        }
      })
      
      if (!currentPlanPayment) {
        return NextResponse.json({
          success: false,
          paymentRequired: true,
          reason: "Payment required for current plan",
          subscriptionPlan: company.subscriptionPlan,
          companyId: company.id
        })
      }
    }

    // Payment check passed
    return NextResponse.json({
      success: true,
      paymentRequired: false,
      subscriptionPlan: company.subscriptionPlan,
      status: company.status
    })

  } catch (error) {
    console.error("Payment status check error:", error)
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}
