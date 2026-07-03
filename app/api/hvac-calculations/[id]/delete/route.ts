import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(request)
    const { id } = await params
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      )
    }

    // Check if calculation exists and belongs to user's company
    const existingCalculation = await prisma.hvacCalculation.findFirst({
      where: {
        id: id,
        companyId: user.companyId as any,
      },
    })

    if (!existingCalculation) {
      return NextResponse.json(
        { success: false, error: "HVAC calculation not found" },
        { status: 404 }
      )
    }

    // Delete the calculation
    await prisma.hvacCalculation.delete({
      where: { id },
    })

    return NextResponse.json({
      success: true,
      message: "HVAC calculation deleted successfully",
    })
  } catch (error) {
    console.error("Delete HVAC calculation error:", error)
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}
