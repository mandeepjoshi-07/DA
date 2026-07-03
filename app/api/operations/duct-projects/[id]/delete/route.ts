import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params

    // Check if duct project exists and belongs to user's company
    const existingDuctProject = await prisma.ductProject.findFirst({
      where: {
        id,
        companyId: user.companyId,
      },
    })

    if (!existingDuctProject) {
      return NextResponse.json({ 
        success: false, 
        error: "Duct project not found" 
      }, { status: 404 })
    }

    // Delete duct project (cascade will handle related records)
    await prisma.ductProject.delete({
      where: { id },
    })

    return NextResponse.json({
      success: true,
      message: "Duct project deleted successfully",
    })
  } catch (error) {
    console.error("Error deleting duct project:", error)
    return NextResponse.json({ 
      success: false, 
      error: "Failed to delete duct project" 
    }, { status: 500 })
  }
}
