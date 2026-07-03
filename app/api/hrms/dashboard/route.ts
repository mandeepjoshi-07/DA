import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import { prisma } from "@/lib/db"

const db = prisma as any

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId)
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    if (!["admin", "super_admin", "hr_admin", "manager"].includes(user.role))
      return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 })

    const todayStr = new Date().toISOString().split("T")[0]

    const [
      todayAttendance,
      outsidePending,
      pendingLeaves,
      totalEmployees,
    ] = await Promise.all([
      // Today's attendance counts
      db.$queryRawUnsafe(`
        SELECT
          COUNT(*) as total,
          SUM(CASE WHEN a.checkIn IS NOT NULL AND a.checkOut IS NOT NULL THEN 1 ELSE 0 END) as present,
          SUM(CASE WHEN a.checkIn IS NOT NULL AND a.checkOut IS NULL THEN 1 ELSE 0 END) as working,
          SUM(CASE WHEN TIME(a.checkIn) > COALESCE(u.shiftStart, '09:30:00') THEN 1 ELSE 0 END) as lateToday
        FROM attendance a
        LEFT JOIN users u ON u.id = a.userId
        WHERE a.companyId = ? AND DATE(a.date) = ?
      `, user.companyId, todayStr),

      // Outside office pending count
      db.$queryRawUnsafe(`
        SELECT COUNT(*) as count FROM attendance
        WHERE companyId = ? AND isOutsideOffice = 1 AND approvalStatus = 'pending'
      `, user.companyId),

      // Pending leave requests
      db.$queryRawUnsafe(`
        SELECT COUNT(*) as count FROM leave_applications
        WHERE companyId = ? AND status = 'pending'
      `, user.companyId),

      // Total active employees
      db.$queryRawUnsafe(`
        SELECT COUNT(*) as count FROM users
        WHERE companyId = ? AND isActive = 1 AND role != 'super_admin'
      `, user.companyId),
    ])

    const att  = todayAttendance[0] || {}
    const presentCount  = Number(att.present || 0)
    const workingCount  = Number(att.working || 0)
    const totalEmp      = Number(totalEmployees[0]?.count || 0)
    const absentCount   = Math.max(0, totalEmp - presentCount - workingCount)

    return NextResponse.json({
      success: true,
      data: {
        today: {
          present:         presentCount + workingCount,
          absent:          absentCount,
          pendingApproval: Number(att.pendingApproval || 0),
          lateToday:       Number(att.lateToday || 0),
          total:           Number(att.total || 0),
        },
        outsideOfficePending: Number(outsidePending[0]?.count || 0),
        pendingLeaves:        Number(pendingLeaves[0]?.count  || 0),
        totalEmployees:       totalEmp,
      },
    })
  } catch (error: any) {
    console.error("HRMS dashboard error:", error?.message)
    return NextResponse.json({ success: false, error: error?.message || "Failed" }, { status: 500 })
  }
}
