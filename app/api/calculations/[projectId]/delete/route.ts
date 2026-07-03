import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function POST(request: NextRequest, { params }: { params: { projectId: string } }) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { projectId } = await params

    // Check if calculation exists and belongs to user's company
            const existingCalculation = await prisma.ductCalculation.findFirst({
          where: {
            projectId,
            ductProject: {
              companyId: user.companyId,
            },
          },
        })

    if (!existingCalculation) {
      return NextResponse.json({ 
        success: false, 
        error: "Calculation not found" 
      }, { status: 404 })
    }

            // Delete calculation
        await prisma.ductCalculation.delete({
          where: { id: existingCalculation.id },
        })

    return NextResponse.json({
      success: true,
      message: "Calculation deleted successfully",
    })
  } catch (error) {
    console.error("Error deleting calculation:", error)
    return NextResponse.json({ 
      success: false, 
      error: "Failed to delete calculation" 
    }, { status: 500 })
  }
}
