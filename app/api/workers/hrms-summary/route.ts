import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedWorker } from "@/lib/auth"
import { prisma } from "@/lib/db"

const db = prisma as any

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedWorker(request)
    if (!user) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const today = new Date().toISOString().split("T")[0]
    const year  = new Date().getFullYear()
    const month = new Date().getMonth() + 1
    const monthStart = `${year}-${String(month).padStart(2, "0")}-01`
    const monthEnd   = new Date(year, month, 0).toISOString().split("T")[0]

    // Run all queries in parallel
    const [todayRows, monthRows, balanceRows, leaveRows] = await Promise.all([
      // Today's attendance
      db.$queryRawUnsafe(
        `SELECT id, checkIn, checkOut, status, totalMinutes, workHours, isOutsideOffice, approvalStatus
         FROM attendance WHERE userId = ? AND DATE(date) = ? LIMIT 1`,
        user.id, today
      ),
      // Monthly attendance summary
      db.$queryRawUnsafe(
        `SELECT status, COUNT(*) as cnt
         FROM attendance
         WHERE userId = ? AND DATE(date) >= ? AND DATE(date) <= ?
         GROUP BY status`,
        user.id, monthStart, monthEnd
      ),
      // Leave balances for this year
      db.$queryRawUnsafe(
        `SELECT lb.totalDays, lb.usedDays, lb.remainingDays,
                lt.name as leaveTypeName, lt.code as leaveTypeCode
         FROM leave_balances lb
         JOIN leave_types lt ON lt.id = lb.leaveTypeId
         WHERE lb.userId = ? AND lb.year = ?`,
        user.id, year
      ),
      // Recent leave applications (last 5)
      db.$queryRawUnsafe(
        `SELECT la.id, la.startDate, la.endDate, la.totalDays, la.status, la.reason,
                lt.name as leaveTypeName
         FROM leave_applications la
         LEFT JOIN leave_types lt ON lt.id = la.leaveTypeId
         WHERE la.userId = ?
         ORDER BY la.createdAt DESC LIMIT 5`,
        user.id
      ),
    ])

    // Build monthly summary map
    const summaryMap: Record<string, number> = {}
    for (const row of monthRows as any[]) {
      summaryMap[String(row.status)] = Number(row.cnt)
    }

    const presentDays = (summaryMap["present"] || 0) + (summaryMap["late"] || 0)
    const absentDays  = summaryMap["absent"] || 0
    const onLeaveDays = summaryMap["on_leave"] || 0
    const pendingDays = summaryMap["pending_approval"] || 0

    const todayRecord = (todayRows as any[])[0] || null

    return NextResponse.json({
      success: true,
      data: {
        today: todayRecord ? {
          checkIn:       todayRecord.checkIn,
          checkOut:      todayRecord.checkOut,
          status:        todayRecord.status,
          totalMinutes:  todayRecord.totalMinutes ? Number(todayRecord.totalMinutes) : null,
          workHours:     todayRecord.workHours    ? String(todayRecord.workHours)    : null,
          isOutsideOffice: todayRecord.isOutsideOffice === 1 || todayRecord.isOutsideOffice === true,
          approvalStatus: todayRecord.approvalStatus,
        } : null,
        monthSummary: {
          present: presentDays,
          absent:  absentDays,
          onLeave: onLeaveDays,
          pending: pendingDays,
          total:   presentDays + absentDays + onLeaveDays + pendingDays,
        },
        leaveBalances: (balanceRows as any[]).map(b => ({
          leaveTypeName: b.leaveTypeName,
          leaveTypeCode: b.leaveTypeCode,
          totalDays:     Number(b.totalDays || 0),
          usedDays:      Number(b.usedDays || 0),
          remainingDays: Number(b.remainingDays || 0),
        })),
        recentLeaves: (leaveRows as any[]).map(l => ({
          id:            l.id,
          startDate:     l.startDate,
          endDate:       l.endDate,
          totalDays:     Number(l.totalDays || 0),
          status:        l.status,
          reason:        l.reason,
          leaveTypeName: l.leaveTypeName,
        })),
      }
    })
  } catch (error: any) {
    console.error("HRMS summary error:", error?.message)
    return NextResponse.json({ success: false, error: error?.message || "Failed" }, { status: 500 })
  }
}
