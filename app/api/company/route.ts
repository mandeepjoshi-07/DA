import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { requireAuth } from "@/lib/auth"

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

    // Core columns always present in the DB.
    const coreSelect = {
      id: true,
      name: true,
      email: true,
      phone: true,
      address: true,
      city: true,
      state: true,
      zipCode: true,
      website: true,
      logoUrl: true,
      subscriptionPlan: true,
      billingCycle: true,
      status: true,
      onboardingCompleted: true,
      timezone: true,
      dateFormat: true,
      currency: true,
      language: true,
      createdAt: true,
      updatedAt: true,
    } as const

    // HVAC factor columns are in the Prisma schema but not in every legacy
    // migration. Try the full select; if the DB rejects it, fall back to
    // the core select so the settings page still loads.
    let company: any = null
    try {
      company = await prisma.company.findUnique({
        where: { id: user.companyId },
        select: {
          ...coreSelect,
          hvacGlassFactor: true,
          hvacWallFactor: true,
          hvacRoofFactor: true,
          hvacPartitionFactor: true,
          hvacGlassPartitionFactor: true,
          hvacAdpSelected: true,
          hvacAdpIndicated: true,
        },
      })
    } catch (e: any) {
      console.warn(
        "Company fetch with HVAC columns failed; retrying without them:",
        e?.message || e
      )
      company = await prisma.company.findUnique({
        where: { id: user.companyId },
        select: coreSelect,
      })
    }

    if (!company) {
      return NextResponse.json({ success: false, error: "Company not found" }, { status: 404 })
    }

    return NextResponse.json({
      success: true,
      company: company,
    })
  } catch (error: any) {
    console.error("Company fetch error:", error)
    return NextResponse.json(
      {
        success: false,
        error:
          process.env.NODE_ENV === "production"
            ? "Internal server error"
            : error?.message || "Internal server error",
      },
      { status: 500 }
    )
  }
}
