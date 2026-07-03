import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    // Get all users who can be project managers (admin, manager, owner roles only)
    const managers = await prisma.user.findMany({
      where: {
        companyId: user.companyId,
        isActive: true,
        role: {
          in: ["owner", "admin", "manager","worker","technician"],
        },
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        role: true,
        phone: true,
        isActive: true,
      },
      orderBy: [{ role: "asc" }, { firstName: "asc" }, { lastName: "asc" }],
    })

    return NextResponse.json({
      success: true,
      data: managers,
    })
  } catch (error) {
    console.error("Get managers error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
