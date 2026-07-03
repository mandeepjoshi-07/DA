import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    // Check if maintenance record exists and belongs to user's company
    const maintenance = await prisma.maintenanceRecord.findFirst({
      where: {
        id: params.id,
        companyId: user.companyId!,
      },
    })

    if (!maintenance) {
      return NextResponse.json(
        { success: false, error: "Maintenance record not found" },
        { status: 404 }
      )
    }

    // Delete maintenance record
    await prisma.maintenanceRecord.delete({
      where: { id: params.id },
    })

    return NextResponse.json({
      success: true,
      message: "Maintenance record deleted successfully",
    })
  } catch (error) {
    console.error("Delete maintenance error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
