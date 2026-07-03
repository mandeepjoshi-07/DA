import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

// GET — fetch pending outside-office attendance for admin
export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const isAdmin = ["admin", "super_admin", "hr_admin"].includes(user.role)
    if (!isAdmin) return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 })

    const records: any[] = await prisma.$queryRawUnsafe(`
      SELECT a.*, u.firstName, u.lastName, u.employeeId, u.designation
      FROM attendance a
      JOIN users u ON u.id = a.userId
      WHERE a.companyId = ? AND a.isOutsideOffice = 1
      ORDER BY a.createdAt DESC
      LIMIT 50
    `, user.companyId)

    const data = records.map(r => ({
      id: r.id, userId: r.userId, date: r.date,
      checkIn: r.checkIn, checkOut: r.checkOut,
      status: r.status, workHours: r.workHours,
      ipAddress: r.ipAddress, latitude: r.latitude, longitude: r.longitude,
      isOutsideOffice: r.isOutsideOffice, approvalStatus: r.approvalStatus,
      approvedBy: r.approvedBy, approvedAt: r.approvedAt,
      user: { firstName: r.firstName, lastName: r.lastName, employeeId: r.employeeId, designation: r.designation }
    }))

    return NextResponse.json({ success: true, data })
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error?.message }, { status: 500 })
  }
}

// POST — approve or reject
export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const isAdmin = ["admin", "super_admin", "hr_admin"].includes(user.role)
    if (!isAdmin) return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 })

    const { attendanceId, action } = await request.json()
    if (!attendanceId || !["approve", "reject"].includes(action))
      return NextResponse.json({ success: false, error: "Invalid request" }, { status: 400 })

    const approvalStatus = action === "approve" ? "approved" : "rejected"
    const newStatus = action === "approve" ? "present" : "absent"
    const now = new Date()

    // Try hrms_attendance first, fallback to attendance table
    await prisma.$executeRawUnsafe(
      `UPDATE attendance SET approvalStatus=?, status=?, approvedBy=?, approvedAt=?, updatedAt=? WHERE id=?`,
      approvalStatus, newStatus, user.id, now, now, attendanceId
    )

    return NextResponse.json({ success: true, message: `Attendance ${approvalStatus}` })
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error?.message }, { status: 500 })
  }
}
