import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    const canEditStatus = ["admin", "super_admin", "hr_admin"].includes(user?.role || "")
    if (!user || !canEditStatus) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { attendanceId, status } = body

    if (!attendanceId || !status) {
      return NextResponse.json({ success: false, error: "Missing attendance Id or status" }, { status: 400 })
    }

    await prisma.$executeRawUnsafe(
      `UPDATE attendance SET status = ?, updatedAt = ? WHERE id = ? AND companyId = ?`,
      status, new Date(), attendanceId, user.companyId
    )

    return NextResponse.json({ success: true, message: "Status updated successfully" })
  } catch (error: any) {
    console.error("Attendance Status Update Error:", error)
    return NextResponse.json({ success: false, error: "Failed to update attendance status" }, { status: 500 })
  }
}
