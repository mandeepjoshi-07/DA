import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const authUser = await getAuthenticatedUser(request)
    if (!authUser?.id) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const user = await prisma.user.findUnique({ where: { id: authUser.id }, select: { companyId: true } })
    if (!user?.companyId) return NextResponse.json({ success: false, error: "Company not found" }, { status: 404 })

    const clients = await prisma.client.findMany({
      where: { companyId: user.companyId, deletedAt: null, isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, email: true, phone: true },
    })

    return NextResponse.json({ success: true, data: clients })
  } catch (error) {
    console.error("GET /api/clients/active error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}


