import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedWorker } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { NotificationHelper } from "@/lib/utils/notification-helper"
import { getCompanyDateFormat, formatDateServer } from "@/lib/utils/server-date-format"

const db = prisma as any

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedWorker(request)
    if (!user) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const { searchParams } = new URL(request.url)
    const page  = parseInt(searchParams.get("page")  || "1")
    const limit = parseInt(searchParams.get("limit") || "20")
    const offset = (page - 1) * limit

    const [leaves, balances, leaveTypes] = await Promise.all([
      db.$queryRawUnsafe(`
        SELECT la.id, la.startDate, la.endDate, la.totalDays, la.days, la.halfDay,
               la.reason, la.status, la.createdAt, la.attachment,
               la.clarificationRequest, la.remarks,
               lt.name as leaveTypeName, lt.code as leaveTypeCode
        FROM leave_applications la
        LEFT JOIN leave_types lt ON lt.id = la.leaveTypeId
        WHERE (la.userId = ? OR la.employeeId = ?)
        ORDER BY la.createdAt DESC
        LIMIT ? OFFSET ?
      `, user.id, user.id, limit, offset),
      db.$queryRawUnsafe(`
        SELECT lb.totalDays, lb.usedDays, lb.remainingDays,
               lt.name as leaveTypeName, lt.code as leaveTypeCode
        FROM leave_balances lb
        JOIN leave_types lt ON lt.id = lb.leaveTypeId
        WHERE lb.userId = ? AND lb.year = ?
      `, user.id, new Date().getFullYear()),
      db.$queryRawUnsafe(`
        SELECT id, name, code, maxDays FROM leave_types WHERE companyId = ? AND isActive = 1
        ORDER BY name
      `, user.companyId),
    ])

    return NextResponse.json({
      success: true,
      data: {
        leaves: (leaves as any[]).map(l => ({
          id:                   l.id,
          startDate:            l.startDate,
          endDate:              l.endDate,
          totalDays:            Number(l.totalDays || l.days || 0),
          halfDay:              l.halfDay === 1 || l.halfDay === true,
          reason:               l.reason,
          status:               String(l.status || "pending"),
          createdAt:            l.createdAt,
          attachment:           l.attachment,
          clarificationRequest: l.clarificationRequest,
          remarks:              l.remarks,
          leaveTypeName:        l.leaveTypeName || "",
          leaveTypeCode:        l.leaveTypeCode || "",
        })),
        balances: (balances as any[]).map(b => ({
          leaveTypeName: b.leaveTypeName,
          leaveTypeCode: b.leaveTypeCode,
          totalDays:     Number(b.totalDays     || 0),
          usedDays:      Number(b.usedDays      || 0),
          remainingDays: Number(b.remainingDays || 0),
        })),
        leaveTypes: (leaveTypes as any[]).map(lt => ({
          id:      lt.id,
          name:    lt.name,
          code:    lt.code,
          maxDays: lt.maxDays ? Number(lt.maxDays) : null,
        })),
      }
    })
  } catch (error: any) {
    console.error("Associate leaves GET error:", error?.message)
    return NextResponse.json({ success: false, error: error?.message || "Failed" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedWorker(request)
    if (!user) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const body = await request.json()
    const { leaveTypeId, startDate, endDate, reason, halfDay = false } = body

    if (!leaveTypeId || !startDate || !endDate)
      return NextResponse.json({ success: false, error: "Leave type, start date and end date are required" }, { status: 400 })

    const start = new Date(startDate)
    const end   = new Date(endDate)

    if (end < start)
      return NextResponse.json({ success: false, error: "End date must be after start date" }, { status: 400 })
    if (start < new Date(new Date().toDateString()))
      return NextResponse.json({ success: false, error: "Cannot apply leave for past dates" }, { status: 400 })

    // Calculate working days
    let workingDays = 0
    const cur = new Date(start)
    while (cur <= end) {
      if (cur.getDay() !== 0 && cur.getDay() !== 6) workingDays++
      cur.setDate(cur.getDate() + 1)
    }
    if (halfDay) workingDays = 0.5

    // Overlap check
    const overlap: any[] = await db.$queryRawUnsafe(`
      SELECT id FROM leave_applications
      WHERE (userId = ? OR employeeId = ?)
        AND status NOT IN ('rejected','cancelled')
        AND startDate <= ? AND endDate >= ?
      LIMIT 1
    `, user.id, user.id, end, start)
    if (overlap.length)
      return NextResponse.json({ success: false, error: "You already have a leave for overlapping dates" }, { status: 400 })

    // Leave balance check
    const leaveType: any[] = await db.$queryRawUnsafe(
      `SELECT * FROM leave_types WHERE id = ? LIMIT 1`, leaveTypeId
    )
    if (!leaveType.length)
      return NextResponse.json({ success: false, error: "Invalid leave type" }, { status: 400 })

    const lt = leaveType[0]
    if (lt.maxDays > 0) {
      const year = start.getFullYear()
      const balance: any[] = await db.$queryRawUnsafe(
        `SELECT remainingDays FROM leave_balances WHERE userId = ? AND leaveTypeId = ? AND year = ? LIMIT 1`,
        user.id, leaveTypeId, year
      )
      if (balance.length && balance[0].remainingDays < workingDays)
        return NextResponse.json({ success: false, error: `Insufficient ${lt.name} balance. Available: ${balance[0].remainingDays} days` }, { status: 400 })
    }

    const id  = `la_${Date.now()}_${Math.random().toString(36).slice(2)}`
    const now = new Date()

    await db.$executeRawUnsafe(
      `INSERT INTO leave_applications (id, userId, employeeId, leaveTypeId, startDate, endDate, days, totalDays, halfDay, status, reason, appliedAt, companyId, createdAt, updatedAt)
       VALUES (?,?,?,?,?,?,?,?,?,'pending',?,?,?,?,?)`,
      id, user.id, user.id, leaveTypeId, start, end,
      workingDays, workingDays, halfDay ? 1 : 0,
      reason || null, now, user.companyId, now, now
    )

    // Notify admins/managers
    try {
      const companyDateFormat = await getCompanyDateFormat(user.companyId)
      await NotificationHelper.notifyCompanyUsers(
        user.companyId,
        "New Leave Request",
        `${user.firstName} ${user.lastName} has submitted a leave request for ${workingDays} day(s) starting ${formatDateServer(start, companyDateFormat)}`,
        "info",
        [user.id],
        `/hrms/leaves`
      )
    } catch {}

    return NextResponse.json({ success: true, message: "Leave application submitted successfully" }, { status: 201 })
  } catch (error: any) {
    console.error("Associate leaves POST error:", error?.message)
    return NextResponse.json({ success: false, error: error?.message || "Failed to submit" }, { status: 500 })
  }
}
