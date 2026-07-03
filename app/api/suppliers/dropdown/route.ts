import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const authuser = await getAuthenticatedUser(request)
    if (!authuser?.id) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    // Get user's company
    const user = await prisma.user.findUnique({
      where: { id: authuser.id },
      select: { companyId: true },
    })

    if (!user?.companyId) {
      return NextResponse.json({ success: false, error: "Company not found" }, { status: 404 })
    }

    // Get all active suppliers for the company (for dropdown)
    const suppliers = await prisma.supplier.findMany({
      where: {
        companyId: user.companyId,
        status: "active", // Only show active suppliers
      },
      select: {
        id: true,
        name: true,
        category: true,
      },
      orderBy: {
        name: "asc",
      },
    })

    return NextResponse.json({
      success: true,
      data: suppliers,
    })
  } catch (error) {
    console.error("GET /api/suppliers/dropdown error:", error)
    return NextResponse.json(
      {
        success: false,
        error: "Internal server error",
      },
      { status: 500 },
    )
  }
}
