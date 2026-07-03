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

    const { searchParams } = new URL(request.url)
    const month  = parseInt(searchParams.get("month") || String(new Date().getMonth() + 1))
    const year   = parseInt(searchParams.get("year")  || String(new Date().getFullYear()))
    const fromStr = `${year}-${String(month).padStart(2, "0")}-01`
    const toDate  = new Date(year, month, 0)
    const toStr   = `${year}-${String(month).padStart(2, "0")}-${String(toDate.getDate()).padStart(2, "0")}`

    const rows: any[] = await db.$queryRawUnsafe(`
      SELECT
        a.id, a.userId, a.date, a.checkIn, a.checkOut,
        a.status, a.workHours, a.totalMinutes,
        a.latitude, a.longitude, a.ipAddress,
        a.isOutsideOffice, a.approvalStatus,
        a.approvedBy, a.approvedAt, a.notes,
        u.firstName, u.lastName, u.employeeId, u.designation,
        ap.firstName as approverFirstName, ap.lastName as approverLastName
      FROM attendance a
      LEFT JOIN users u  ON u.id  = a.userId
      LEFT JOIN users ap ON ap.id = a.approvedBy
      WHERE a.companyId = ?
        AND DATE(a.date) >= ? AND DATE(a.date) <= ?
        AND a.isOutsideOffice = 1
      ORDER BY a.date DESC, a.checkIn DESC
    `, user.companyId, fromStr, toStr)

    const data = rows.map((r: any) => ({
      id:             r.id,
      date:           r.date,
      checkIn:        r.checkIn,
      checkOut:       r.checkOut,
      status:         r.status,
      workHours:      r.workHours ? String(r.workHours) : null,
      latitude:       r.latitude  ? Number(r.latitude)  : null,
      longitude:      r.longitude ? Number(r.longitude) : null,
      ipAddress:      r.ipAddress || null,
      approvalStatus: r.approvalStatus || null,
      approvedAt:     r.approvedAt || null,
      notes:          r.notes || null,
      user: {
        id:          r.userId,
        firstName:   r.firstName   || "",
        lastName:    r.lastName    || "",
        employeeId:  r.employeeId  || null,
        designation: r.designation || null,
      },
      approver: r.approvedBy ? {
        firstName: r.approverFirstName || "",
        lastName:  r.approverLastName  || "",
      } : null,
    }))

    return NextResponse.json({ success: true, data })
  } catch (error: any) {
    console.error("Outside office report error:", error?.message)
    return NextResponse.json({ success: false, error: error?.message || "Failed" }, { status: 500 })
  }
}
