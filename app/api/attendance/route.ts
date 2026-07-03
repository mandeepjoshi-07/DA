import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

const db = prisma as any

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const from       = searchParams.get("from") || ""
    const to         = searchParams.get("to")   || ""
    const month      = parseInt(searchParams.get("month") || String(new Date().getMonth() + 1))
    const year       = parseInt(searchParams.get("year")  || String(new Date().getFullYear()))
    const employeeId = searchParams.get("employeeId") || ""

    const startStr = from || new Date(year, month - 1, 1).toISOString().split("T")[0]
    const endStr   = to   || new Date(year, month, 0).toISOString().split("T")[0]

    const isAdmin = ["admin", "hr_admin", "manager", "super_admin"].includes(user.role)

    let records: any[]

    if (employeeId) {
      records = await db.$queryRawUnsafe(`
        SELECT a.id, a.userId, a.date, a.checkIn, a.checkOut,
          a.status, a.workHours, a.notes, a.createdAt,
          a.totalBreakMinutes, a.breakStart, a.breakEnd,
          a.ipAddress, a.latitude, a.longitude, a.isOutsideOffice, a.approvalStatus,
          u.firstName, u.lastName, u.employeeId as empId
        FROM attendance a
        JOIN users u ON u.id = a.userId
        WHERE a.companyId = ? AND a.userId = ? AND a.date BETWEEN ? AND ?
        ORDER BY a.date DESC
      `, user.companyId, employeeId, startStr, endStr)
    } else if (isAdmin) {
      records = await db.$queryRawUnsafe(`
        SELECT a.id, a.userId, a.date, a.checkIn, a.checkOut,
          a.status, a.workHours, a.notes, a.createdAt,
          a.totalBreakMinutes, a.breakStart, a.breakEnd,
          a.ipAddress, a.latitude, a.longitude, a.isOutsideOffice, a.approvalStatus,
          u.firstName, u.lastName, u.employeeId as empId
        FROM attendance a
        JOIN users u ON u.id = a.userId
        WHERE a.companyId = ? AND a.date BETWEEN ? AND ?
        ORDER BY a.date DESC, u.firstName ASC
      `, user.companyId, startStr, endStr)
    } else {
      records = await db.$queryRawUnsafe(`
        SELECT a.id, a.userId, a.date, a.checkIn, a.checkOut,
          a.status, a.workHours, a.notes, a.createdAt,
          a.totalBreakMinutes, a.breakStart, a.breakEnd,
          a.ipAddress, a.latitude, a.longitude, a.isOutsideOffice, a.approvalStatus,
          u.firstName, u.lastName, u.employeeId as empId
        FROM attendance a
        JOIN users u ON u.id = a.userId
        WHERE a.companyId = ? AND a.userId = ? AND a.date BETWEEN ? AND ?
        ORDER BY a.date DESC
      `, user.companyId, user.id, startStr, endStr)
    }

    const data = (records as any[]).map(r => ({
      id:                 r.id,
      userId:             r.userId,
      date:               r.date,
      checkIn:            r.checkIn,
      checkOut:           r.checkOut,
      status:             r.status,
      workHours:          r.workHours,
      notes:              r.notes,
      createdAt:          r.createdAt,
      totalBreakMinutes:  Number(r.totalBreakMinutes) || 0,
      breakStart:         r.breakStart,
      breakEnd:           r.breakEnd,
      ipAddress:          r.ipAddress,
      latitude:           r.latitude,
      longitude:          r.longitude,
      isOutsideOffice:    r.isOutsideOffice,
      approvalStatus:     r.approvalStatus,
      user: {
        firstName:  r.firstName,
        lastName:   r.lastName,
        employeeId: r.empId,
      },
    }))

    const stats = {
      total:   data.length,
      present: data.filter(r => r.status === "present").length,
      absent:  data.filter(r => r.status === "absent").length,
      late:    data.filter(r => r.status === "late").length,
      halfDay: data.filter(r => r.status === "half_day").length,
    }

    return NextResponse.json({ success: true, data, stats })
  } catch (error: any) {
    console.error("Attendance GET error:", error?.message)
    return NextResponse.json({ success: false, error: "Failed to fetch attendance" }, { status: 500 })
  }
}
