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
    const month = parseInt(searchParams.get("month") || String(new Date().getMonth() + 1))
    const year  = parseInt(searchParams.get("year")  || String(new Date().getFullYear()))
    const fromStr = `${year}-${String(month).padStart(2, "0")}-01`
    const toDate  = new Date(year, month, 0)
    const toStr   = `${year}-${String(month).padStart(2, "0")}-${String(toDate.getDate()).padStart(2, "0")}`

    // Leave applications breakdown by type for the month
    const byType: any[] = await db.$queryRawUnsafe(`
      SELECT
        lt.name as leaveTypeName, lt.code as leaveTypeCode,
        COUNT(la.id) as totalRequests,
        SUM(CASE WHEN la.status = 'approved' THEN 1 ELSE 0 END) as approved,
        SUM(CASE WHEN la.status = 'rejected' THEN 1 ELSE 0 END) as rejected,
        SUM(CASE WHEN la.status = 'pending'  THEN 1 ELSE 0 END) as pending,
        SUM(CASE WHEN la.status = 'approved' THEN la.totalDays ELSE 0 END) as totalDaysTaken
      FROM leave_applications la
      LEFT JOIN leave_types lt ON lt.id = la.leaveTypeId
      WHERE la.companyId = ?
        AND la.startDate >= ? AND la.startDate <= ?
      GROUP BY lt.id, lt.name, lt.code
      ORDER BY totalRequests DESC
    `, user.companyId, fromStr, toStr)

    // Per-employee leave usage this month
    const byEmployee: any[] = await db.$queryRawUnsafe(`
      SELECT
        u.id as userId, u.firstName, u.lastName, u.employeeId, u.designation,
        COUNT(la.id) as totalRequests,
        SUM(CASE WHEN la.status = 'approved' THEN la.totalDays ELSE 0 END) as daysTaken,
        SUM(CASE WHEN la.status = 'pending'  THEN 1 ELSE 0 END) as pendingCount
      FROM leave_applications la
      LEFT JOIN users u ON u.id = COALESCE(la.userId, la.employeeId)
      WHERE la.companyId = ?
        AND la.startDate >= ? AND la.startDate <= ?
      GROUP BY u.id, u.firstName, u.lastName, u.employeeId, u.designation
      ORDER BY daysTaken DESC
    `, user.companyId, fromStr, toStr)

    // Overall leave balance summary for all employees
    const balanceSummary: any[] = await db.$queryRawUnsafe(`
      SELECT
        lt.name as leaveTypeName, lt.code as leaveTypeCode,
        SUM(lb.totalDays) as totalAllocated,
        SUM(lb.usedDays)  as totalUsed,
        SUM(lb.remainingDays) as totalRemaining,
        COUNT(DISTINCT lb.userId) as employeeCount
      FROM leave_balances lb
      JOIN leave_types lt ON lt.id = lb.leaveTypeId
      JOIN users u ON u.id = lb.userId
      WHERE u.companyId = ? AND lb.year = ?
      GROUP BY lt.id, lt.name, lt.code
      ORDER BY lt.name
    `, user.companyId, year)

    return NextResponse.json({
      success: true,
      data: {
        byType: byType.map((r: any) => ({
          leaveTypeName:  r.leaveTypeName  || "Unknown",
          leaveTypeCode:  r.leaveTypeCode  || "",
          totalRequests:  Number(r.totalRequests || 0),
          approved:       Number(r.approved || 0),
          rejected:       Number(r.rejected || 0),
          pending:        Number(r.pending  || 0),
          totalDaysTaken: Number(r.totalDaysTaken || 0),
        })),
        byEmployee: byEmployee.map((r: any) => ({
          userId:        r.userId,
          firstName:     r.firstName    || "",
          lastName:      r.lastName     || "",
          employeeId:    r.employeeId   || null,
          designation:   r.designation  || null,
          totalRequests: Number(r.totalRequests || 0),
          daysTaken:     Number(r.daysTaken || 0),
          pendingCount:  Number(r.pendingCount || 0),
        })),
        balanceSummary: balanceSummary.map((r: any) => ({
          leaveTypeName:    r.leaveTypeName || "Unknown",
          leaveTypeCode:    r.leaveTypeCode || "",
          totalAllocated:   Number(r.totalAllocated  || 0),
          totalUsed:        Number(r.totalUsed        || 0),
          totalRemaining:   Number(r.totalRemaining   || 0),
          employeeCount:    Number(r.employeeCount    || 0),
        })),
      }
    })
  } catch (error: any) {
    console.error("Leave stats report error:", error?.message)
    return NextResponse.json({ success: false, error: error?.message || "Failed" }, { status: 500 })
  }
}
