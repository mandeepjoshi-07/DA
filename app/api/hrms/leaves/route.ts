import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { NotificationHelper } from "@/lib/utils/notification-helper"
import { getCompanyDateFormat, formatDateServer } from "@/lib/utils/server-date-format"

const db = prisma as any

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId)
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const { searchParams } = new URL(request.url)
    const status = searchParams.get("status") || ""
    const page   = parseInt(searchParams.get("page") || "1")
    const limit  = parseInt(searchParams.get("limit") || "50")
    const offset = (page - 1) * limit
    const isAdmin   = ["admin", "super_admin"].includes(user.role)
    const isManager  = user.role === "manager"
    const isHR       = user.role === "hr_admin"

    let query = `
      SELECT la.id, la.userId, la.employeeId, la.leaveTypeId,
        la.startDate, la.endDate, la.days, la.totalDays, la.halfDay,
        la.reason, la.status, la.appliedAt, la.createdAt,
        la.approverId, la.approvedAt, la.remarks, la.clarificationRequest,
        la.attachment,
        lt.name as leaveTypeName, lt.code as leaveTypeCode,
        u.firstName, u.lastName, u.employeeId as empId, u.role as userRole,
        ap.firstName as approverFirstName, ap.lastName as approverLastName
      FROM leave_applications la
      LEFT JOIN leave_types lt ON lt.id = la.leaveTypeId
      LEFT JOIN users u ON u.id = COALESCE(la.userId, la.employeeId)
      LEFT JOIN users ap ON ap.id = la.approverId
      WHERE la.companyId = ?
    `
    const params: any[] = [user.companyId]

    if (isAdmin || isHR) {
      // admin sees all; HR sees all
    } else if (isManager) {
      // manager sees: own leaves + leaves of non-manager/non-admin employees
      query += ` AND (la.userId = ? OR la.employeeId = ? OR (
        SELECT role FROM users WHERE id = COALESCE(la.userId, la.employeeId) LIMIT 1
      ) NOT IN ('admin','super_admin','manager','hr_admin'))`
      params.push(user.id, user.id)
    } else {
      // employee sees only own
      query += ` AND (la.userId = ? OR la.employeeId = ?)`
      params.push(user.id, user.id)
    }
    if (status)   { query += ` AND la.status = ?`; params.push(status) }
    query += ` ORDER BY la.createdAt DESC LIMIT ? OFFSET ?`
    params.push(limit, offset)

    const rows: any[] = await db.$queryRawUnsafe(query, ...params)

    const data = rows.map(r => ({
      id: r.id, startDate: r.startDate, endDate: r.endDate,
      totalDays: Number(r.totalDays ?? r.days ?? 0),
      halfDay: r.halfDay === 1 || r.halfDay === true,
      reason: r.reason,
      status: String(r.status || 'pending'),
      createdAt: r.createdAt, attachment: r.attachment,
      clarificationRequest: r.clarificationRequest,
      user: { id: r.userId || r.employeeId, firstName: r.firstName || "", lastName: r.lastName || "", employeeId: r.empId, role: r.userRole || "" },
      leaveType: { id: r.leaveTypeId, name: r.leaveTypeName || "", code: r.leaveTypeCode || "" },
      approver: r.approverId ? { id: r.approverId, firstName: r.approverFirstName || "", lastName: r.approverLastName || "" } : null,
    }))

    return NextResponse.json({ success: true, data })
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error?.message || "Failed" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId)
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const body = await request.json()
    const { leaveTypeId, startDate, endDate, reason, halfDay = false } = body

    if (!leaveTypeId || !startDate || !endDate)
      return NextResponse.json({ success: false, error: "Leave type, start date and end date are required" }, { status: 400 })

    const start = new Date(startDate)
    const end   = new Date(endDate)

    // Date validation
    if (end < start)
      return NextResponse.json({ success: false, error: "End date must be after start date" }, { status: 400 })
    if (start < new Date(new Date().toDateString()))
      return NextResponse.json({ success: false, error: "Cannot apply leave for past dates" }, { status: 400 })

    // Calculate days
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
      return NextResponse.json({ success: false, error: "You already have a leave application for overlapping dates" }, { status: 400 })

    // Leave balance check (skip for LWP and WFH)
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

    // Notify based on applicant role:
    // manager applies → notify admin/super_admin
    // others apply → notify manager
    try {
      const companyDateFormat = await getCompanyDateFormat(user.companyId)
      const isApplicantManager = ["manager", "admin", "super_admin", "hr_admin"].includes(user.role)
      const targetRoles = isApplicantManager
        ? ["admin", "super_admin"]
        : ["manager"]
      await NotificationHelper.notifyCompanyUsers(
        user.companyId,
        "New Leave Request",
        `${user.firstName} ${user.lastName} has applied for ${workingDays} day(s) leave starting ${formatDateServer(start, companyDateFormat)}`,
        "info",
        `/hrms/leaves`,
        undefined,
        targetRoles
      )
    } catch (notifErr) {
      console.error("Leave submit notification error:", notifErr)
    }

    return NextResponse.json({ success: true, message: "Leave application submitted successfully" }, { status: 201 })
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error?.message || "Failed to submit" }, { status: 500 })
  }
}
