import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function GET(request: NextRequest, { params }: { params: { projectId: string } }) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { projectId } = await params

    const calculation = await prisma.ductCalculation.findFirst({
      where: {
        projectId,
        ductProject: {
          companyId: user.companyId,
        },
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

    if (!calculation) {
      return NextResponse.json({ 
        success: false, 
        error: "Calculation not found" 
      }, { status: 203 })
    }

    return NextResponse.json({
      success: true,
      data: calculation,
    })
  } catch (error) {
    console.error("Error fetching calculation:", error)
    return NextResponse.json({ 
      success: false, 
      error: "Failed to fetch calculation" 
    }, { status: 500 })
  }
}

export async function PUT(request: NextRequest, { params }: { params: { projectId: string } }) {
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

export async function DELETE(request: NextRequest, { params }: { params: { projectId: string } }) {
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
// Server-compat: alias PUT as POST for proxies that block PUT
export { PUT as POST }
