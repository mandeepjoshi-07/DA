import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { requireSuperAdmin } from "@/lib/auth"

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const authResult = await requireSuperAdmin(request)
    if (authResult instanceof NextResponse) return authResult

    const { id } = params

    // Check if plan exists
    const existingPlan = await prisma.plan.findUnique({
      where: { id }
    })

    if (!existingPlan) {
      return NextResponse.json(
        { success: false, error: "Plan not found" },
        { status: 404 }
      )
    }

    // Check if plan is being used by any companies (using planId field)
    const companiesUsingPlan = await prisma.company.count({
      where: { planId: id }
    })

    if (companiesUsingPlan > 0) {
      return NextResponse.json(
        { 
          success: false, 
          error: `Cannot delete plan. ${companiesUsingPlan} companies are currently using this plan.` 
        },
        { status: 409 }
      )
    }

    // Check if plan is being used in any subscription payments
    const paymentsUsingPlan = await prisma.subscriptionPayment.count({
      where: { subscriptionPlan: existingPlan.displayName }
    })

    if (paymentsUsingPlan > 0) {
      return NextResponse.json(
        { 
          success: false, 
          error: `Cannot delete plan. There are ${paymentsUsingPlan} payment records associated with this plan.` 
        },
        { status: 409 }
      )
    }

    // Delete the plan
    await prisma.plan.delete({
      where: { id },
    })

    return NextResponse.json({ success: true, message: "Plan deleted successfully" })
  } catch (error) {
    console.error("Error deleting plan:", error)
    return NextResponse.json(
      { success: false, error: "Failed to delete plan" }, 
      { status: 500 }
    )
  }
}
