import { type NextRequest, NextResponse } from "next/server"
import { prismaHrms as prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const leaveTypes = await prisma.leaveType.findMany({
      where: { companyId: user.companyId, isActive: true },
      orderBy: { name: "asc" },
    })

    return NextResponse.json({ success: true, data: leaveTypes })
  } catch (error) {
    console.error("LeaveTypes GET error:", error)
    return NextResponse.json({ success: false, error: "Failed to fetch leave types" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }
    if (!["admin", "hr_admin"].includes(user.role)) {
      return NextResponse.json({ success: false, error: "Insufficient permissions" }, { status: 403 })
    }

    const body = await request.json()
    const { name, code, maxDays, carryForward = false } = body

    if (!name) {
      return NextResponse.json({ success: false, error: "name is required" }, { status: 400 })
    }

    const leaveType = await prisma.leaveType.create({
      data: {
        name,
        code: code ? code.toUpperCase() : "",
        maxDays: maxDays ? parseInt(maxDays) : null,
        carryForward,
        companyId: user.companyId,
      },
    })

    return NextResponse.json({ success: true, data: leaveType, message: "Leave type created successfully" }, { status: 201 })
  } catch (error) {
    console.error("LeaveTypes POST error:", error)
    return NextResponse.json({ success: false, error: "Failed to create leave type" }, { status: 500 })
  }
}
