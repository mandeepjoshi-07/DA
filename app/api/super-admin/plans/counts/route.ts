import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { requireSuperAdmin } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const authResult = await requireSuperAdmin(request)
    if (authResult instanceof NextResponse) return authResult

    // Get all plans
    const plans = await prisma.plan.findMany({
      select: { id: true, name: true }
    })

    // Get subscription counts for each plan
    const planCounts = await Promise.all(
      plans.map(async (plan) => {
        // Count companies that have this plan as their subscription plan
        const count = await prisma.company.count({
          where: {
            subscriptionPlan: plan.name
          }
        })

        return {
          planId: plan.id,
          count: count
        }
      })
    )

    return NextResponse.json({ success: true, data: planCounts })
  } catch (error: any) {
    console.error("Error fetching plan counts:", error)
    return NextResponse.json(
      { success: false, message: "Failed to fetch plan counts" },
      { status: 500 }
    )
  }
}
