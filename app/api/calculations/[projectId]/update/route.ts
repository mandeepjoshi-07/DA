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
    const body = await request.json()
    const { productName, unit, ductData } = body

    // Check if calculation exists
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

    const updatedCalculation = await prisma.ductCalculation.update({
      where: { id: existingCalculation.id },
      data: {
        unit,
        ductData,
        productName,
      },
      include: {
        ductProject: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    })

    return NextResponse.json({
      success: true,
      data: updatedCalculation,
    })
  } catch (error) {
    console.error("Error updating calculation:", error)
    return NextResponse.json({
      success: false,
      error: "Failed to update calculation"
    }, { status: 500 })
  }
}
