import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import { prisma } from "@/lib/db"

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      )
    }

    if (!user.companyId) {
      return NextResponse.json(
        { success: false, error: "User not associated with any company" },
        { status: 400 }
      )
    }

    // Update company to free plan
    const updatedCompany = await prisma.company.update({
      where: { id: user.companyId },
      data: {
        subscriptionPlan: "Free",
        status: "Active",
        billingCycle: "Monthly"
      }
    })

    // Delete any pending subscription payments for this company
    await prisma.subscriptionPayment.deleteMany({
      where: {
        companyId: user.companyId,
        status: "initiated"
      }
    })

    // Update user data to reflect the change
    const updatedUser = {
      ...user,
      company: updatedCompany,
      paymentRequired: false,
      paymentReason: null
    }

    return NextResponse.json({
      success: true,
      message: "Successfully updated to free plan",
      user: updatedUser,
      company: updatedCompany
    })

  } catch (error) {
    console.error("Update to free plan error:", error)
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}
