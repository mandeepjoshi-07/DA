import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

/**
 * GET /api/hvac-calculations/tr
 * Get TR (Tons of Refrigeration) values for a project
 * Returns simplified response with only TR values from all calculations
 */
export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      )
    }

    const { searchParams } = new URL(request.url)
    const projectId = searchParams.get("projectId")

    if (!projectId) {
      return NextResponse.json(
        { success: false, error: "projectId is required" },
        { status: 400 }
      )
    }

    // Build where clause
    const where: any = {
      projectId: projectId,
    }

    // Get calculations with only spaceOutput field
    const calculations = await (prisma as any).hvacCalculation.findMany({
      where,
      select: {
        id: true,
        spaceName: true,
        spaceOutput: true,
      },
      orderBy: { createdAt: "desc" },
    })

    // Extract TR values from each calculation
    const trData = calculations
      .map((calc: any) => {
        if (!calc.spaceOutput) return null

        const spaceOutput = typeof calc.spaceOutput === 'string' 
          ? JSON.parse(calc.spaceOutput) 
          : calc.spaceOutput

        // Extract TR values from different seasonal calculations
        // Summer TR is in mainCalculationResult.TR
        const summerTR = spaceOutput?.mainCalculationResult?.TR || 0
        // Monsoon TR is in monsoonCal.TR
        const monsoonTR = spaceOutput?.monsoonCal?.TR || 0
        // Winter TR is in winterCal.TR
        const winterTR = spaceOutput?.winterCal?.TR || 0

        // Calculate max TR (use absolute value to handle negative TR in winter)
        // Only consider positive TR values for cooling requirements
        const maxTR = Math.max(
          Math.max(0, summerTR),
          Math.max(0, monsoonTR),
          Math.abs(winterTR) // Winter can be negative (heating), but we want absolute for sizing
        )

        return {
          id: calc.id,
          spaceName: calc.spaceName,
          summerTR: Math.abs(summerTR),
          monsoonTR: Math.abs(monsoonTR),
          winterTR: Math.abs(winterTR),
          maxTR: maxTR,
        }
      })
      .filter((item: any) => item !== null && item.maxTR > 0) // Filter out invalid calculations

    // Calculate total TR across all spaces (sum of max TR from each space)
    const totalTR = trData.reduce((sum: number, item: any) => sum + item.maxTR, 0)

    // Get overall max TR from all spaces
    const overallMaxTR = trData.length > 0 
      ? Math.max(...trData.map((item: any) => item.maxTR))
      : 0

    return NextResponse.json({
      success: true,
      data: {
        totalTR: totalTR,
        maxTR: overallMaxTR,
        spaces: trData,
      },
      message: "TR values retrieved successfully",
    })
  } catch (error) {
    console.error("Get HVAC TR values error:", error)
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}

