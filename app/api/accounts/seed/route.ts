import { NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import { seedDefaultAccountGroups } from "@/lib/utils/account-seed"

/**
 * POST /api/accounts/seed
 * Seed default account groups for the authenticated user's company
 */
export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    await seedDefaultAccountGroups(user.companyId)

    return NextResponse.json({
      success: true,
      message: "Default account groups seeded successfully",
    })
  } catch (error: any) {
    console.error("Error seeding account groups:", error)
    return NextResponse.json(
      {
        success: false,
        error: error.message || "Failed to seed account groups",
      },
      { status: 500 }
    )
  }
}

