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

    // Late login = checked in after shift start (default 09:30)
    // Also capture early logout = checked out before shift end (default 18:30)
    const rows: any[] = await db.$queryRawUnsafe(`
      SELECT
        a.id, a.userId, a.date, a.checkIn, a.checkOut,
        a.status, a.workHours, a.totalMinutes,
        u.firstName, u.lastName, u.employeeId, u.designation,
        u.shiftStart, u.shiftEnd
      FROM attendance a
      LEFT JOIN users u ON u.id = a.userId
      WHERE a.companyId = ?
        AND DATE(a.date) >= ? AND DATE(a.date) <= ?
        AND a.checkIn IS NOT NULL
        AND (
          TIME(a.checkIn) > COALESCE(u.shiftStart, '09:30:00')
          OR (a.checkOut IS NOT NULL AND TIME(a.checkOut) < COALESCE(u.shiftEnd, '18:30:00'))
        )
      ORDER BY a.date DESC, a.checkIn DESC
    `, user.companyId, fromStr, toStr)

    const data = rows.map((r: any) => {
      const shiftStart = r.shiftStart || "09:30"
      const shiftEnd   = r.shiftEnd   || "18:30"
      const checkIn    = r.checkIn ? new Date(r.checkIn) : null
      const checkOut   = r.checkOut ? new Date(r.checkOut) : null

      // Calculate late minutes
      let lateMinutes = 0
      if (checkIn) {
        const [sh, sm] = shiftStart.split(":").map(Number)
        const shiftStartMs = sh * 60 + sm
        const checkInMs    = checkIn.getHours() * 60 + checkIn.getMinutes()
        lateMinutes = Math.max(0, checkInMs - shiftStartMs)
      }

      // Calculate early logout minutes
      let earlyLogoutMinutes = 0
      if (checkOut) {
        const [eh, em] = shiftEnd.split(":").map(Number)
        const shiftEndMs  = eh * 60 + em
        const checkOutMs  = checkOut.getHours() * 60 + checkOut.getMinutes()
        earlyLogoutMinutes = Math.max(0, shiftEndMs - checkOutMs)
      }

      return {
        id: r.id,
        date: r.date,
        checkIn:  r.checkIn,
        checkOut: r.checkOut,
        status:   r.status,
        workHours: r.workHours ? String(r.workHours) : null,
        lateMinutes,
        earlyLogoutMinutes,
        shiftStart,
        shiftEnd,
        user: {
          id:          r.userId,
          firstName:   r.firstName || "",
          lastName:    r.lastName  || "",
          employeeId:  r.employeeId || null,
          designation: r.designation || null,
        },
      }
    })

    return NextResponse.json({ success: true, data })
  } catch (error: any) {
    console.error("Late logins report error:", error?.message)
    return NextResponse.json({ success: false, error: error?.message || "Failed" }, { status: 500 })
  }
}
