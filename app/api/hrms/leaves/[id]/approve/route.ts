import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { NotificationHelper } from "@/lib/utils/notification-helper"
import { ActivityLogService } from "@/lib/services/activity-log.service"

const db = prisma as any

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId)
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    if (!["admin", "super_admin", "hr_admin", "manager"].includes(user.role))
      return NextResponse.json({ success: false, error: "Insufficient permissions" }, { status: 403 })

    const body = await request.json()
    const { action, remarks } = body

    if (!["approve", "reject", "clarify"].includes(action))
      return NextResponse.json({ success: false, error: "Invalid action" }, { status: 400 })

    const existing: any[] = await db.$queryRawUnsafe(
      `SELECT la.*, u.role as applicantRole FROM leave_applications la
       LEFT JOIN users u ON u.id = COALESCE(la.userId, la.employeeId)
       WHERE la.id = ? LIMIT 1`, id
    )
    if (!existing.length)
      return NextResponse.json({ success: false, error: "Leave application not found" }, { status: 404 })

    const app = existing[0]

    // Role-based approval guard:
    // Manager's leave → only admin/super_admin can approve
    // Others' leave → manager, admin, hr_admin can approve
    const applicantRole = app.applicantRole || ""
    const isApplicantManager = ["manager", "admin", "super_admin", "hr_admin"].includes(applicantRole)
    if (isApplicantManager && !["admin", "super_admin"].includes(user.role)) {
      return NextResponse.json({ success: false, error: "Only admin can approve manager's leave" }, { status: 403 })
    }
    if (app.status !== "pending")
      return NextResponse.json({ success: false, error: `Application is already ${app.status}` }, { status: 400 })

    const now = new Date()

    if (action === "clarify") {
      await db.$executeRawUnsafe(
        `UPDATE leave_applications SET clarificationRequest=?, updatedAt=? WHERE id=?`,
        remarks || null, now, id
      )
      return NextResponse.json({ success: true, message: "Clarification requested" })
    }

    const newStatus = action === "approve" ? "approved" : "rejected"

    await db.$executeRawUnsafe(
      `UPDATE leave_applications SET status=?, approverId=?, approvedBy=?, approvedAt=?,
       rejectedBy=?, rejectedAt=?, rejectionReason=?, remarks=?, updatedAt=? WHERE id=?`,
      newStatus,
      action === "approve" ? user.id : null,
      action === "approve" ? user.id : null,
      action === "approve" ? now : null,
      action === "reject"  ? user.id : null,
      action === "reject"  ? now : null,
      action === "reject"  ? (remarks || null) : null,
      remarks || null, now, id
    )

    // If approved — deduct leave balance
    if (action === "approve") {
      const userId = app.userId || app.employeeId
      const days   = parseFloat(app.totalDays || app.days || 0)
      const year   = new Date(app.startDate).getFullYear()

      const balance: any[] = await db.$queryRawUnsafe(
        `SELECT id, remainingDays, usedDays FROM leave_balances WHERE userId=? AND leaveTypeId=? AND year=? LIMIT 1`,
        userId, app.leaveTypeId, year
      )

      if (balance.length) {
        await db.$executeRawUnsafe(
          `UPDATE leave_balances SET usedDays=usedDays+?, remainingDays=remainingDays-? WHERE id=?`,
          days, days, balance[0].id
        )
      }
    }

    // Notify the applicant about the decision
    const employeeId = app.userId || app.employeeId
    if (employeeId) {
      try {
        const actionLabel = action === "approve" ? "Approved" : "Rejected"
        const notifType   = action === "approve" ? "success" : "warning"
        const msg = action === "approve"
          ? `Your leave request has been approved${remarks ? `: ${remarks}` : ""}`
          : `Your leave request has been rejected${remarks ? `. Reason: ${remarks}` : ""}`
        await NotificationHelper.notifyUser(
          user.companyId,
          employeeId,
          `Leave Request ${actionLabel}`,
          msg,
          notifType,
          `/hrms/leaves`
        )
      } catch (notifErr) {
        console.error("Leave approval notification error:", notifErr)
      }
    }

    // Activity log
    try {
      const { ipAddress, userAgent } = ActivityLogService.extractRequestContext(request as unknown as Request)
      await ActivityLogService.logActivity({
        userId: user.id,
        companyId: user.companyId,
        action: `leave_${action}d`,
        description: `${user.firstName} ${user.lastName} ${action}d leave application${remarks ? ` — ${remarks}` : ""}`,
        entityType: "leave_application",
        entityId: id,
        metadata: { leaveId: id, action, remarks, employeeId, ipAddress, userAgent },
      })
    } catch (logErr) {
      console.error("Leave approval activity log error:", logErr)
    }

    return NextResponse.json({ success: true, message: `Leave application ${newStatus}` })
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error?.message || "Failed" }, { status: 500 })
  }
}
